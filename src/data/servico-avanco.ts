import {
  criarCalendarioDaTemporada,
  proximoEvento,
  type EventoCalendario,
} from "../core/calendario/calendario-temporada";
import { compararDatas } from "../core/calendario/datas";
import type { Competicao } from "../core/modelos/competicao";
import type { Partida } from "../core/modelos/partida";
import { jogarRodada, type EscalacaoDoClube, type ResumoDaPartida } from "./servico-rodada";
import { jogarFaseDaCopa, rodadaDaFase } from "./servico-copa-jogo";
import { ehCopaGenerica, jogarFaseDaCopaGenerica } from "./servico-copa-generica";
import { configuracaoDaCopaDoAno, ordemDeEntradaDaCopa } from "./servico-copa-generica-config";
import { datasDaCopa } from "../core/copa/chaveamento";
import { mesesEncerradosEntre } from "../core/financas/receitas";
import { lancarFechamentoMensalDosMesesEncerrados } from "./servico-financas";
import {
  quantidadeDeRodadasDoFormato,
  type RepositoriosDaTemporada,
  type TemporadaIniciada,
} from "./servico-temporada";

export interface ResultadoDoAvanco {
  dataAnterior: string;
  data: string;
  evento: EventoCalendario;
  /** Partidas simuladas, por liga (só quando o evento é uma rodada). */
  rodadas: { competicao: Competicao; resumos: ResumoDaPartida[] }[];
  /** Partida do clube do jogador que ainda precisa ser jogada (só quando o evento é uma rodada). */
  partidaDoTreinador: Partida | null;
}

/** Recarrega as temporadas já criadas do ano (o calendário é refeito a partir do número de clubes). */
export async function carregarTemporadas(
  repositorios: RepositoriosDaTemporada,
  ano: number,
): Promise<TemporadaIniciada[]> {
  const { competicoes, temporadas } = repositorios;
  const ligas = (await competicoes.listar()).filter((competicao) => competicao.tipo === "LIGA");

  const carregadas: TemporadaIniciada[] = [];
  for (const competicao of ligas) {
    const temporada = await temporadas.buscar(competicao.id, ano);
    if (!temporada) throw new Error(`A temporada ${ano} de ${competicao.nome} não foi iniciada.`);
    const clubes = await competicoes.listarIdsDosClubes(competicao.id);
    const calendario = criarCalendarioDaTemporada(
      ano,
      quantidadeDeRodadasDoFormato(clubes.length, competicao.formatoId),
    );
    carregadas.push({ competicao, temporada, calendario });
  }
  return carregadas;
}

/** Partida do clube que já devia ter sido jogada (data até hoje) e continua agendada. */
export async function partidaPendenteDoTreinador(
  repositorios: RepositoriosDaTemporada,
  temporadas: readonly TemporadaIniciada[],
  clubeId: number,
  dataAtual: string,
): Promise<Partida | null> {
  const { partidas } = repositorios;
  for (const { temporada } of temporadas) {
    const rodada = await partidas.proximaRodadaPendente(temporada.id);
    if (rodada === null) continue;
    const daRodada = await partidas.listarDaRodada(temporada.id, rodada);
    const pendente = daRodada.find(
      (partida) =>
        partida.status === "AGENDADA" &&
        (partida.mandanteId === clubeId || partida.visitanteId === clubeId) &&
        compararDatas(partida.data, dataAtual) <= 0,
    );
    if (pendente) return pendente;
  }
  return null;
}

/**
 * Partida pendente do clube em **qualquer** competição do ano da data atual
 * (ligas + copas, task 7.8): varre as temporadas de todas as competições do
 * ano em busca do compromisso vencido mais cedo. É ela que bloqueia o
 * avanço e aponta o próximo compromisso da tela principal — uma partida de
 * copa vencida não pode passar despercebida só porque a liga ainda não chegou.
 */
export async function partidaPendenteEmQualquerCompeticao(
  repositorios: RepositoriosDaTemporada,
  clubeId: number,
  dataAtual: string,
): Promise<Partida | null> {
  const ano = Number(dataAtual.slice(0, 4));
  const { partidas, temporadas } = repositorios;
  let melhor: Partida | null = null;

  for (const competicao of await repositorios.competicoes.listar()) {
    const temporada = await temporadas.buscar(competicao.id, ano);
    if (!temporada) continue;
    const rodada = await partidas.proximaRodadaPendente(temporada.id);
    if (rodada === null) continue;
    const pendente = (await partidas.listarDaRodada(temporada.id, rodada)).find(
      (partida) =>
        partida.status === "AGENDADA" &&
        (partida.mandanteId === clubeId || partida.visitanteId === clubeId) &&
        compararDatas(partida.data, dataAtual) <= 0,
    );
    if (pendente && (melhor === null || compararDatas(pendente.data, melhor.data) < 0)) {
      melhor = pendente;
    }
  }
  return melhor;
}

/**
 * Leva o jogo ao próximo evento do calendário. Numa rodada, simula as duas ligas em modo rápido,
 * menos a partida do clube do jogador. Quem chama grava a data nova no save.
 */
export async function avancar(
  repositorios: RepositoriosDaTemporada,
  escalacaoDoClube: EscalacaoDoClube,
  temporadas: readonly TemporadaIniciada[],
  clubeId: number,
  dataAtual: string,
): Promise<ResultadoDoAvanco> {
  if (await partidaPendenteEmQualquerCompeticao(repositorios, clubeId, dataAtual)) {
    throw new Error("Jogue a partida do seu clube antes de avançar.");
  }

  const calendario = temporadas[0]?.calendario;
  if (!calendario) throw new Error("Não há temporada em andamento.");
  const evento = proximoEvento(calendario, dataAtual);
  if (!evento) throw new Error("A temporada acabou: não há próximo compromisso.");

  // Copa: se o avanço cruza uma data da Copa, joga aquela fase em modo rápido
  // (menos a partida do treinador, que fica agendada). Temporadas abertas pelo
  // sistema genérico usam o serviço genérico; saves da chave antiga seguem
  // pelo caminho legado (`servico-copa-jogo`). Não mexe no calendário da liga.
  const ano = calendario.ano;
  const datasCopa = datasDaCopa(ano);
  const copas = (await repositorios.competicoes.listar()).filter((c) => c.tipo === "COPA");
  for (const copa of copas) {
    const temporadaCopa = await repositorios.temporadas.buscar(copa.id, ano);
    if (!temporadaCopa) continue;
    const todasAsDatas = Object.values(datasCopa).flat();
    const cruzou = todasAsDatas.some(
      (data) => compararDatas(data, dataAtual) > 0 && compararDatas(data, evento.data) <= 0,
    );
    if (!cruzou) continue;
    const daCopa = await repositorios.partidas.listarDaTemporada(temporadaCopa.id);
    const pendentes = daCopa.filter(
      (p) => p.status === "AGENDADA" && compararDatas(p.data, evento.data) <= 0,
    );
    if (await ehCopaGenerica(repositorios, temporadaCopa.id)) {
      const ligasOrdenadas = [...temporadas].sort(
        (a, b) => (a.competicao.nivel ?? 99) - (b.competicao.nivel ?? 99),
      );
      const clubesPorNivel: number[][] = [];
      for (const t of ligasOrdenadas) {
        clubesPorNivel.push(await repositorios.competicoes.listarIdsDosClubes(t.competicao.id));
      }
      const participantesOrdenados = ordemDeEntradaDaCopa(clubesPorNivel);
      const config = configuracaoDaCopaDoAno(ano, participantesOrdenados.length);
      const indices = [...new Set(pendentes.map((p) => p.rodada - 1))].sort((a, b) => a - b);
      for (const indice of indices) {
        await jogarFaseDaCopaGenerica(
          repositorios,
          repositorios.obterBanco,
          escalacaoDoClube,
          config,
          {
            temporadaId: temporadaCopa.id,
            indiceFase: indice,
            participantesOrdenados,
            clubeDoTreinador: clubeId,
            seedBase: ano,
          },
        );
      }
    } else {
      const fasesParaJogar = [...new Set(pendentes.map((p) => rodadaDaFase(p.rodada)))];
      for (const fase of fasesParaJogar) {
        await jogarFaseDaCopa(
          repositorios,
          repositorios.obterBanco,
          temporadaCopa.id,
          fase,
          clubeId,
          ano,
        );
      }
    }
  }

  const rodadas: ResultadoDoAvanco["rodadas"] = [];
  let partidaDoTreinador: Partida | null = null;
  if (evento.tipo === "RODADA" && evento.rodada !== undefined) {
    for (const { competicao, temporada } of temporadas) {
      const resumos = await jogarRodada(
        repositorios,
        escalacaoDoClube,
        temporada.id,
        evento.rodada,
        { exceto: clubeId },
      );
      rodadas.push({ competicao, resumos });
    }
    partidaDoTreinador =
      (await partidaPendenteEmQualquerCompeticao(repositorios, clubeId, evento.data)) ??
      (await partidaPendenteDoTreinador(repositorios, temporadas, clubeId, evento.data));
  }

  // Fechamento mensal: ao cruzar a virada de mês, lança folha salarial e
  // patrocínio dos meses encerrados para todos os clubes das ligas.
  const mesesEncerrados = mesesEncerradosEntre(dataAtual, evento.data);
  if (mesesEncerrados.length > 0) {
    const clubeIds = new Set<number>();
    for (const { competicao } of temporadas) {
      for (const id of await repositorios.competicoes.listarIdsDosClubes(competicao.id)) {
        clubeIds.add(id);
      }
    }
    await lancarFechamentoMensalDosMesesEncerrados(
      await repositorios.obterBanco(),
      [...clubeIds],
      mesesEncerrados,
    );
  }

  return { dataAnterior: dataAtual, data: evento.data, evento, rodadas, partidaDoTreinador };
}
