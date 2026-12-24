import {
  criarCalendarioDaTemporada,
  proximoEvento,
  type EventoCalendario,
} from "../core/calendario/calendario-temporada";
import { compararDatas } from "../core/calendario/datas";
import type { Competicao } from "../core/modelos/competicao";
import type { Partida } from "../core/modelos/partida";
import {
  atualizarStatusDaTemporada,
  comCacheDeEscalacoes,
  jogarRodada,
  type EscalacaoDoClube,
  type ResumoDaPartida,
} from "./servico-rodada";
import { jogarFaseDaCopa, rodadaDaFase } from "./servico-copa-jogo";
import {
  ehCopaGenerica,
  intercalarEntradaTardia,
  jogarFaseDaCopaGenerica,
  reagendarProximaFaseDaCopa,
  type ConfiguracaoDeCopa,
} from "./servico-copa-generica";
import {
  configuracaoDaCopaDoAno,
  configuracaoDaCopaNacional,
  ordemDeEntradaDaCopa,
} from "./servico-copa-generica-config";
import { datasDaCopa } from "../core/copa/chaveamento";
import { mesesEncerradosEntre } from "../core/financas/receitas";
import { lancarFechamentoMensalDosMesesEncerrados } from "./servico-financas";
import { expirarContratosVencidos } from "./servico-mercado";
import { clubeIdsDaTemporada } from "./classificacao-da-temporada";
import {
  FORMATO_COPA_NACIONAL,
  ligasDaCopaNacional,
  ligasParticipantesDaCopa,
} from "./servico-copa";
import { jogarRodadasVencidasDaCopaDeFase } from "./servico-copa-fases";
import { gerarRodadaSeguinteDosPlayoffs } from "./servico-playoffs-liga";
import { gerarSegundaFaseDeGrupos } from "./servico-segunda-fase";
import { gerarRodadaSeguinteDoSuico } from "./servico-suico-liga";
import {
  quantidadeDeRodadasDoFormato,
  totalRodadasDeclaradas,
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

/**
 * Recarrega as temporadas já criadas do ano. A quantidade de rodadas vem das
 * partidas persistidas (maior `rodada` gravada) — assim formatos de grupos
 * recarregam com o calendário da abertura (8.4), e não com a conta global;
 * sem partidas persistidas, cai na conta por formato/clubes.
 */
export async function carregarTemporadas(
  repositorios: RepositoriosDaTemporada,
  ano: number,
): Promise<TemporadaIniciada[]> {
  const { competicoes, temporadas, partidas } = repositorios;
  const ligas = (await competicoes.listar()).filter((competicao) => competicao.tipo === "LIGA");

  const carregadas: TemporadaIniciada[] = [];
  for (const competicao of ligas) {
    const temporada = await temporadas.buscar(competicao.id, ano);
    if (!temporada) throw new Error(`A temporada ${ano} de ${competicao.nome} não foi iniciada.`);
    const persistidas = await partidas.listarDaTemporada(temporada.id);
    const rodadasPersistidas = persistidas.reduce((maior, p) => Math.max(maior, p.rodada), 0);
    const quantidadeDeClubes = (
      await clubeIdsDaTemporada(
        competicoes,
        repositorios.participacoes,
        competicao.id,
        temporada.id,
      )
    ).length;
    // Playoffs (8.4-2): as rodadas eliminatórias ainda não existem como
    // partidas no meio da fase regular, mas as datas já são do calendário.
    const declaradas = totalRodadasDeclaradas(competicao, quantidadeDeClubes);
    const calendario = criarCalendarioDaTemporada(
      ano,
      declaradas ??
        (rodadasPersistidas > 0
          ? rodadasPersistidas
          : quantidadeDeRodadasDoFormato(quantidadeDeClubes, competicao.formatoId)),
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
    // Consulta filtrada no banco (8.7-1): só as agendadas vencidas DESTE
    // clube, já na ordem data/rodada/id — fases seguintes da copa podem
    // estar agendadas com datas anteriores à rodada pendente da liga, e uma
    // perna da copa vencida não pode ficar invisível atrás dela.
    const pendente = (await partidas.listarPendentesDoClube(temporada.id, clubeId, dataAtual))[0];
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

  // Fim de contrato (8.6): quem venceu antes do dia do evento fica livre e sai
  // do elenco antes de qualquer partida do avanço. Contrato que vence NO dia
  // do evento ainda vale (o jogador joga a partida da data e sai depois).
  await expirarContratosVencidos(await repositorios.obterBanco(), evento.data);

  // Cache de escalações do passo (8.7-1): criada DEPOIS da expiração, vale
  // para as simulações deste avanço (liga + copas) — o elenco não muda
  // dentro do passo, e clube repetido entre competições lê o banco uma vez só.
  const escalacaoCacheada = comCacheDeEscalacoes(escalacaoDoClube);

  // Copa: se o avanço cruza uma data da Copa, joga aquela fase em modo rápido
  // (menos a partida do treinador, que fica agendada). Temporadas abertas pelo
  // sistema genérico usam o serviço genérico; saves da chave antiga seguem
  // pelo caminho legado (`servico-copa-jogo`). Não mexe no calendário da liga.
  const ano = calendario.ano;
  const copas = (await repositorios.competicoes.listar()).filter((c) => c.tipo === "COPA");
  for (const copa of copas) {
    const temporadaCopa = await repositorios.temporadas.buscar(copa.id, ano);
    if (!temporadaCopa) continue;
    // O gatilho é a data das partidas agendadas da própria copa: fases da
    // chave genérica podem cair em meses sem evento de liga (fevereiro),
    // então o avanço as alcança pela data da partida — e, ao jogar uma
    // fase, as seguintes viram pendências das próximas chamadas (a data do
    // evento continua sendo a da liga). Datas reais de `datasDaCopa` seguem
    // como rede de segurança para saves antigos da chave legada.
    const daCopa = await repositorios.partidas.listarDaTemporada(temporadaCopa.id);
    // Inclui vencidas (data <= dataAtual): fases agendadas para meses sem
    // evento de liga (fevereiro) ficam no passado quando o avanço seguinte
    // chega e precisam ser alcançadas, não ignoradas para sempre. Marcadores
    // de bye (auto-confronto) nunca são partidas reais.
    const pendentes = daCopa.filter(
      (p) =>
        p.status === "AGENDADA" &&
        p.mandanteId !== p.visitanteId &&
        compararDatas(p.data, evento.data) <= 0,
    );
    // Fase anterior toda finalizada mas a seguinte ainda não agendada (a
    // cascata do avanço pode ter parado na partida do treinador): o serviço
    // genérico reagenda a partir dos resultados — dispara mesmo sem pendente
    // na janela, desde que exista data real da copa cruzada pelo avanço.
    const cruzouDataReal = Object.values(datasDaCopa(ano))
      .flat()
      .some((data) => compararDatas(data, dataAtual) > 0 && compararDatas(data, evento.data) <= 0);
    const faseAnteriorFechada =
      daCopa.length > 0 &&
      daCopa.filter((p) => p.mandanteId !== p.visitanteId).every((p) => p.status === "FINALIZADA");
    if (pendentes.length === 0 && !cruzouDataReal && !faseAnteriorFechada) continue;
    if (pendentes.length === 0 && !faseAnteriorFechada) continue;
    void cruzouDataReal;
    // Copa de fase única (8.4-6): suíça e fase de liga não são mata-mata —
    // as rodadas vencidas são jogadas/gereadas rodada a rodada, sem usar a
    // chave genérica nem o legado.
    if (copa.formatoId === "copa-suico" || copa.formatoId === "copa-fase-de-liga") {
      await jogarRodadasVencidasDaCopaDeFase(
        repositorios,
        copa,
        temporadaCopa,
        evento.data,
        clubeId,
        escalacaoCacheada,
      );
      continue;
    }
    if (await ehCopaGenerica(repositorios, temporadaCopa.id)) {
      let participantesOrdenados: number[];
      let config: ConfiguracaoDeCopa;
      if (copa.formatoId === FORMATO_COPA_NACIONAL) {
        // Copa nacional declarada (9.5): TODAS as ligas do país entram, pela
        // MESMA seleção da abertura — a primeira divisão é a entrada tardia
        // (só na chave) e as demais dividem o pool das preliminares.
        const idsLigas = new Set(
          ligasDaCopaNacional(
            temporadas.map((t) => t.competicao),
            copa,
          ).map((c) => c.id),
        );
        const ligasOrdenadas = [...temporadas]
          .filter((t) => idsLigas.has(t.competicao.id))
          .sort((a, b) => (a.competicao.nivel ?? 99) - (b.competicao.nivel ?? 99));
        const clubesPorNivel: number[][] = [];
        for (const t of ligasOrdenadas) {
          clubesPorNivel.push(
            await clubeIdsDaTemporada(
              repositorios.competicoes,
              repositorios.participacoes,
              t.competicao.id,
              t.temporada.id,
            ),
          );
        }
        const nivelMinimo = ligasOrdenadas[0]?.competicao.nivel ?? 99;
        const entrada = clubesPorNivel
          .filter((_, i) => (ligasOrdenadas[i]!.competicao.nivel ?? 99) === nivelMinimo)
          .flat();
        const inferiores = ordemDeEntradaDaCopa(
          clubesPorNivel.filter(
            (_, i) => (ligasOrdenadas[i]!.competicao.nivel ?? 99) !== nivelMinimo,
          ),
        );
        config = configuracaoDaCopaNacional(ano, entrada, inferiores);
        participantesOrdenados =
          inferiores.length > config.entradaTardia!.sobreviventesNecessarios
            ? inferiores
            : intercalarEntradaTardia(entrada, inferiores);
      } else {
        // Legado genérico: participantes = Série A + Série B, pela MESMA
        // seleção da abertura (ligasParticipantesDaCopa).
        const idsParticipantes = new Set(
          ligasParticipantesDaCopa(temporadas.map((t) => t.competicao)).map((c) => c.id),
        );
        const ligasOrdenadas = [...temporadas]
          .filter((t) => idsParticipantes.has(t.competicao.id))
          .sort((a, b) => (a.competicao.nivel ?? 99) - (b.competicao.nivel ?? 99));
        const clubesPorNivel: number[][] = [];
        for (const t of ligasOrdenadas) {
          clubesPorNivel.push(
            await clubeIdsDaTemporada(
              repositorios.competicoes,
              repositorios.participacoes,
              t.competicao.id,
              t.temporada.id,
            ),
          );
        }
        participantesOrdenados = ordemDeEntradaDaCopa(clubesPorNivel);
        config = configuracaoDaCopaDoAno(ano, participantesOrdenados.length);
      }
      // Destravamento: fase anterior fechada sem a seguinte agendada (a
      // cascata de uma chamada anterior parou na pendência do treinador).
      await reagendarProximaFaseDaCopa(repositorios, temporadaCopa.id, config);
      // Cascata dentro do intervalo: jogar uma fase agenda a seguinte.
      // Todas as fases do intervalo são jogadas enquanto suas datas couberem
      // na janela do avanço (data <= evento.data) — fases futuras não são
      // antecipadas, e a cascata não deixa uma fase para trás sem o evento
      // da liga a alcançar.
      for (;;) {
        const todas = await repositorios.partidas.listarDaTemporada(temporadaCopa.id);
        const agendadas = todas.filter(
          (p) => p.status === "AGENDADA" && p.mandanteId !== p.visitanteId,
        );
        if (agendadas.length === 0) break;
        const naJanela = agendadas.filter((p) => compararDatas(p.data, evento.data) <= 0);
        if (naJanela.length === 0) break;
        const indice = Math.min(...naJanela.map((p) => p.rodada - 1));
        await jogarFaseDaCopaGenerica(
          repositorios,
          repositorios.obterBanco,
          escalacaoCacheada,
          config,
          {
            temporadaId: temporadaCopa.id,
            indiceFase: indice,
            participantesOrdenados,
            clubeDoTreinador: clubeId,
            seedBase: ano,
          },
        );
        const restamDaFase = (
          await repositorios.partidas.listarDaTemporada(temporadaCopa.id)
        ).filter((p) => p.status === "AGENDADA" && p.rodada === indice + 1);
        if (restamDaFase.length > 0) break; // partida do treinador pendente: fase não fecha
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
    for (const entrada of temporadas) {
      const { competicao, temporada } = entrada;
      // Rodadas progressivas (playoffs 8.4-2, suíço 8.4-4): gera a pendente
      // antes de jogar (cobre a fase/rodada fechada pela partida 2D do
      // treinador) e tenta de novo depois da rodada (cobre o que esta rodada
      // acabou de fechar). Cada gerador ignora formatos que não são dele.
      await gerarRodadaSeguinteDosPlayoffs(
        repositorios,
        competicao,
        temporada.id,
        entrada.calendario,
      );
      await gerarRodadaSeguinteDoSuico(repositorios, competicao, temporada.id, entrada.calendario);
      await gerarSegundaFaseDeGrupos(repositorios, competicao, temporada.id, entrada.calendario);
      // Temporadas com menos rodadas que a global (ex.: D com 24 × A com 38)
      // já encerraram: os geradores acima rodaram (no-op), e jogar a rodada
      // nelas lançaria "a temporada acabou" como erro — aqui é só pular.
      const proximaDesta = await repositorios.partidas.proximaRodadaPendente(temporada.id);
      const resumos =
        proximaDesta === null
          ? []
          : await jogarRodada(repositorios, escalacaoCacheada, temporada.id, evento.rodada, {
              exceto: clubeId,
            });
      await gerarRodadaSeguinteDosPlayoffs(
        repositorios,
        competicao,
        temporada.id,
        entrada.calendario,
      );
      await gerarRodadaSeguinteDoSuico(repositorios, competicao, temporada.id, entrada.calendario);
      await gerarSegundaFaseDeGrupos(repositorios, competicao, temporada.id, entrada.calendario);
      // Os geradores podem ter inserido partidas AGENDADA depois que
      // jogarRodada derivou o status — rederiva para não ficar ENCERRADA
      // com jogos pendentes até a rodada seguinte.
      await atualizarStatusDaTemporada(repositorios, temporada.id);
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
    for (const { competicao, temporada } of temporadas) {
      const ids = await clubeIdsDaTemporada(
        repositorios.competicoes,
        repositorios.participacoes,
        competicao.id,
        temporada.id,
      );
      for (const id of ids) clubeIds.add(id);
    }
    await lancarFechamentoMensalDosMesesEncerrados(
      await repositorios.obterBanco(),
      [...clubeIds],
      mesesEncerrados,
    );
  }

  return { dataAnterior: dataAtual, data: evento.data, evento, rodadas, partidaDoTreinador };
}
