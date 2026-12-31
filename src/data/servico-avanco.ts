import {
  anoDaTemporadaEm,
  eventosDoCalendario,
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
import {
  intercalarEntradaTardia,
  jogarFaseDaCopaGenerica,
  reagendarProximaFaseDaCopa,
} from "./servico-copa-generica";
import { configuracaoDaCopaNacional, ordemDeEntradaDaCopa } from "./servico-copa-generica-config";
import { mesesEncerradosEntre } from "../core/financas/receitas";
import { lancarFechamentoMensalDosMesesEncerrados } from "./servico-financas";
import { expirarContratosVencidos } from "./servico-mercado";
import { clubeIdsDaTemporada } from "./classificacao-da-temporada";
import { ligasDaCopaNacional } from "./servico-copa";
import { jogarRodadasVencidasDaCopaDeFase } from "./servico-copa-fases";
import { gerarRodadaSeguinteDosPlayoffs } from "./servico-playoffs-liga";
import { gerarSegundaFaseDeGrupos } from "./servico-segunda-fase";
import { gerarRodadaSeguinteDoSuico } from "./servico-suico-liga";
import {
  criarCalendarioDaCompeticao,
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
  const { competicoes, temporadas } = repositorios;
  const ligas = (await competicoes.listar()).filter(
    (competicao) => competicao.tipo === "LIGA" || competicao.tipo === "ESTADUAL",
  );

  const pares: { competicao: Competicao; temporada: TemporadaIniciada["temporada"] }[] = [];
  for (const competicao of ligas) {
    const temporada = await temporadas.buscar(competicao.id, ano);
    if (!temporada) throw new Error(`A temporada ${ano} de ${competicao.nome} não foi iniciada.`);
    pares.push({ competicao, temporada });
  }
  return montarIniciadas(repositorios, pares);
}

/**
 * Temporada corrente de UMA competição numa data (9.49): a do ano de
 * referência do seu modelo; se ela já encerrou, a próxima (pré-criada pela
 * virada — o vão de junho/julho europeu); sem próxima, ela mesma.
 */
export async function temporadaNaData(
  repositorios: RepositoriosDaTemporada,
  competicao: Competicao,
  dataJogo: string,
): Promise<TemporadaIniciada["temporada"] | null> {
  const ano = anoDaTemporadaEm(dataJogo, competicao.modelo);
  const atual = await repositorios.temporadas.buscar(competicao.id, ano);
  if (atual && atual.status !== "ENCERRADA") return atual;
  const proxima = await repositorios.temporadas.buscar(competicao.id, ano + 1);
  return proxima ?? atual;
}

/** Temporadas correntes de todas as ligas na data do jogo (save misto, 9.49). */
export async function carregarTemporadasNaData(
  repositorios: RepositoriosDaTemporada,
  dataJogo: string,
): Promise<TemporadaIniciada[]> {
  const ligas = (await repositorios.competicoes.listar()).filter(
    (competicao) => competicao.tipo === "LIGA" || competicao.tipo === "ESTADUAL",
  );
  const pares: { competicao: Competicao; temporada: TemporadaIniciada["temporada"] }[] = [];
  for (const competicao of ligas) {
    const temporada = await temporadaNaData(repositorios, competicao, dataJogo);
    if (!temporada) {
      throw new Error(`A temporada de ${competicao.nome} em ${dataJogo} não foi iniciada.`);
    }
    pares.push({ competicao, temporada });
  }
  return montarIniciadas(repositorios, pares);
}

async function montarIniciadas(
  repositorios: RepositoriosDaTemporada,
  pares: readonly { competicao: Competicao; temporada: TemporadaIniciada["temporada"] }[],
): Promise<TemporadaIniciada[]> {
  const { competicoes, partidas } = repositorios;
  const carregadas: TemporadaIniciada[] = [];
  for (const { competicao, temporada } of pares) {
    const ano = temporada.ano;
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
    const calendario = criarCalendarioDaCompeticao(
      competicao,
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
  const { partidas, temporadas } = repositorios;
  let melhor: Partida | null = null;

  for (const competicao of await repositorios.competicoes.listar()) {
    // Chave da temporada em curso NESTA competição (9.48): europeia em
    // jan–mai pertence à temporada iniciada no agosto anterior.
    const ano = anoDaTemporadaEm(dataAtual, competicao.modelo);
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
 * Próximo evento pela UNIÃO dos calendários de todas as divisões (9.36):
 * divisões podem ter quantidades de rodadas diferentes — a temporada só
 * "acaba" quando o último calendário acaba, e rodadas de uma divisão não
 * ficam órfãs depois do FIM de outra. No mesmo dia, um só evento (a rodada
 * de cada liga vem do calendário dela no passo de simulação).
 */
function proximoEventoDeTodas(
  temporadas: readonly TemporadaIniciada[],
  dataAtual: string,
): EventoCalendario | null {
  const eventos = temporadas
    .flatMap((t) => eventosDoCalendario(t.calendario))
    .filter((evento) => compararDatas(evento.data, dataAtual) > 0)
    .sort(
      (a, b) => compararDatas(a.data, b.data) || ORDEM_DO_EVENTO[a.tipo] - ORDEM_DO_EVENTO[b.tipo],
    );
  const visto = new Set<string>();
  for (const evento of eventos) {
    const chave = `${evento.data}:${evento.tipo}:${evento.rodada ?? ""}`;
    if (visto.has(chave)) continue;
    visto.add(chave);
    return evento;
  }
  return null;
}

const ORDEM_DO_EVENTO: Record<EventoCalendario["tipo"], number> = {
  JANELA_ABRE: 0,
  JANELA_FECHA: 1,
  RODADA: 2,
  FIM_TEMPORADA: 3,
};

/**
 * Leva o jogo ao próximo evento do calendário. Numa rodada, simula as ligas em modo rápido,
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

  if (temporadas.length === 0) throw new Error("Não há temporada em andamento.");
  const evento = proximoEventoDeTodas(temporadas, dataAtual);
  if (!evento) throw new Error("A temporada acabou: não há próximo compromisso.");
  const calendario = temporadas[0]!.calendario;

  // Fim de contrato (8.6): quem venceu antes do dia do evento fica livre e sai
  // do elenco antes de qualquer partida do avanço. Contrato que vence NO dia
  // do evento ainda vale (o jogador joga a partida da data e sai depois).
  await expirarContratosVencidos(await repositorios.obterBanco(), evento.data);

  // Cache de escalações do passo (8.7-1): criada DEPOIS da expiração, vale
  // para as simulações deste avanço (liga + copas) — o elenco não muda
  // dentro do passo, e clube repetido entre competições lê o banco uma vez só.
  const escalacaoCacheada = comCacheDeEscalacoes(escalacaoDoClube);

  // Copa: o avanço alcança as fases pela data das partidas agendadas da
  // própria copa (podem cair em meses sem evento de liga) e, ao jogar uma
  // fase, as seguintes viram pendências das próximas chamadas. Não mexe no
  // calendário da liga.
  const ano = calendario.ano;
  const copas = (await repositorios.competicoes.listar()).filter((c) => c.tipo === "COPA");
  for (const copa of copas) {
    const temporadaCopa = await repositorios.temporadas.buscar(copa.id, ano);
    if (!temporadaCopa) continue;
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
    // reagenda a partir dos resultados.
    const faseAnteriorFechada =
      daCopa.length > 0 &&
      daCopa.filter((p) => p.mandanteId !== p.visitanteId).every((p) => p.status === "FINALIZADA");
    if (pendentes.length === 0 && !faseAnteriorFechada) continue;
    // Copa de fase única (8.4-6): suíça e fase de liga não são mata-mata —
    // as rodadas vencidas são jogadas/gereadas rodada a rodada, sem a chave.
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
    // Copa nacional (9.5/9.7): TODAS as ligas do país entram, pela MESMA
    // seleção da abertura — a primeira divisão é a entrada tardia (só na
    // chave) e as demais dividem o pool das preliminares. Único formato de
    // mata-mata de copa desde a remoção do A+B legado (saves antigos do
    // formato antigo não avançam mais a copa — registrado no MARCOS.md).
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
      clubesPorNivel.filter((_, i) => (ligasOrdenadas[i]!.competicao.nivel ?? 99) !== nivelMinimo),
    );
    const config = configuracaoDaCopaNacional(ano, entrada, inferiores, copa.modelo);
    const participantesOrdenados =
      inferiores.length > config.entradaTardia!.sobreviventesNecessarios
        ? inferiores
        : intercalarEntradaTardia(entrada, inferiores);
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
      const restamDaFase = (await repositorios.partidas.listarDaTemporada(temporadaCopa.id)).filter(
        (p) => p.status === "AGENDADA" && p.rodada === indice + 1,
      );
      if (restamDaFase.length > 0) break; // partida do treinador pendente: fase não fecha
    }
  }

  const rodadas: ResultadoDoAvanco["rodadas"] = [];
  let partidaDoTreinador: Partida | null;
  // Rodadas rodam em QUALQUER evento (9.41): a rodada de uma divisão pode
  // cair na mesma data de um evento de janela de outra (ex.: 31/mar fecha a
  // janela E é rodada dos estaduais às quartas) — cada liga decide pela
  // própria data; quem não tem rodada nela não faz nada.
  {
    for (const entrada of temporadas) {
      const { competicao, temporada } = entrada;
      // Cada divisão joga a rodada DA PRÓPRIA DATA (9.36): divisões com
      // quantidades de rodadas diferentes têm calendários próprios; numa
      // data sem rodada dela, nada a fazer (a liga acabou ou descansa).
      const rodadaDesta = entrada.calendario.datasDasRodadas.indexOf(evento.data) + 1;
      if (rodadaDesta < 1) {
        rodadas.push({ competicao, resumos: [] });
        continue;
      }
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
          : await jogarRodada(repositorios, escalacaoCacheada, temporada.id, rodadaDesta, {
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
