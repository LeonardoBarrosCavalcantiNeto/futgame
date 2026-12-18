import { Aleatorio } from "../core/aleatorio";
import { resultadoParaGravar } from "../engine/eventos-para-gravar";
import { forcaMediaDoElenco } from "../engine/ia-tatica";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { simularPartidaRapida } from "../engine/simulacao-rapida";
import type { Banco } from "./banco";
import {
  decidirConfrontoEliminatorio,
  montarFaseSeguinte,
  montarPrimeiraFase,
  type FaseEliminatoria,
  type FormatoEliminatoria,
  type OpcoesEliminatoria,
} from "../core/competicoes/eliminatorias";
import { lancarFinancasDaPartida } from "./servico-financas";
import type { EscalacaoDoClube } from "./servico-rodada";
import type { RepositoriosDaTemporada } from "./servico-temporada";

/**
 * Serviço genérico de copas (task 7.6): monta a chave a partir da lista de
 * participantes ordenada por mérito — entrada escalonada por byes quando o
 * total não é potência de dois (a matemática fecha sempre), formato por
 * fase (jogo único/ida e volta/final neutra) e progressão automática dos
 * classificados. Substitui a Copa especial atual na integração (7.8);
 * até lá convive sem tocá-la.
 *
 * Codificação no banco: `rodada` = índice da fase + 1 (1 = primeira fase),
 * igual ao padrão já usado pela Copa atual.
 */
export interface ConfiguracaoDeCopa {
  /** Formato por fase; a última fase é a final. */
  formatosPorFase: readonly FormatoEliminatoria[];
  campoNeutroNaFinal?: boolean;
  /** Datas por fase e perna: datasPorFase[fase][perna]. */
  datasPorFase: readonly (readonly string[])[];
}

function opcoesDe(config: ConfiguracaoDeCopa): OpcoesEliminatoria {
  return { campoNeutroNaFinal: config.campoNeutroNaFinal ?? false };
}

function partidasDaFase(fase: FaseEliminatoria, rodada: number, config: ConfiguracaoDeCopa) {
  const datas = config.datasPorFase[fase.indice] ?? [];
  const partidas: { rodada: number; data: string; mandanteId: number; visitanteId: number }[] = [];
  for (const confronto of fase.confrontos) {
    if (confronto.bye) continue;
    confronto.jogos.forEach((jogo, perna) => {
      const data = datas[perna] ?? datas[datas.length - 1];
      if (!data) throw new Error(`Faltam datas para a fase ${fase.nome} (perna ${perna + 1}).`);
      partidas.push({ rodada, data, mandanteId: jogo.casaId, visitanteId: jogo.foraId });
    });
  }
  return partidas;
}

/**
 * Agenda a primeira fase da copa genérica: só os confrontos reais viram
 * partidas; byes avançam automaticamente (devolvidos junto da chave).
 */
export async function agendarPrimeiraFaseDaCopa(
  repositorios: RepositoriosDaTemporada,
  temporadaId: number,
  participantesOrdenados: readonly number[],
  config: ConfiguracaoDeCopa,
): Promise<{ fase: FaseEliminatoria; totalDeFases: number }> {
  const formatoPrimeira = config.formatosPorFase[0] ?? "jogo-unico";
  const { fase, totalDeFases } = montarPrimeiraFase(
    participantesOrdenados,
    formatoPrimeira,
    opcoesDe(config),
  );
  const partidas = partidasDaFase(fase, 1, config);
  if (partidas.length > 0) {
    await repositorios.partidas.inserirCalendario(temporadaId, partidas);
  }
  return { fase, totalDeFases };
}

/**
 * Temporada da copa genérica tem a fase 1 gravada pela chave semeada (com
 * byes): a quantidade de partidas reais da rodada 1 não é potência de dois
 * de confrontos completos da chave antiga (que gravava 10 confrontos).
 * Usado para o avanço escolher o caminho novo vs. o legado em saves antigos.
 */
export async function ehCopaGenerica(
  repositorios: RepositoriosDaTemporada,
  temporadaId: number,
): Promise<boolean> {
  const rodada1 = await repositorios.partidas.listarDaRodada(temporadaId, 1);
  if (rodada1.length === 0) return false;
  const pares = new Set(
    rodada1.map((p) => [p.mandanteId, p.visitanteId].sort((a, b) => a - b).join("-")),
  );
  return pares.size !== rodada1.length || pares.size % 2 === 1 || pares.size !== 10;
}

/**
 * Joga uma fase eliminatória em modo rápido (exceto a partida do clube do
 * treinador, que fica agendada para a 2D), decide os vencedores por
 * confronto e agenda a fase seguinte. Devolve os vencedores em ordem de
 * chave e o campeão, se a fase era a final.
 */
export async function jogarFaseDaCopaGenerica(
  repositorios: RepositoriosDaTemporada,
  obterBanco: () => Promise<Banco>,
  escalacaoDoClube: EscalacaoDoClube,
  config: ConfiguracaoDeCopa,
  dados: {
    temporadaId: number;
    indiceFase: number;
    /** Ordem de mérito original dos participantes (para reconstruir byes da 1ª fase). */
    participantesOrdenados: readonly number[];
    clubeDoTreinador: number | null;
    seedBase: number;
  },
): Promise<{ vencedores: number[]; campeao: number | null }> {
  const { partidas } = repositorios;
  const rodada = dados.indiceFase + 1;
  const daRodada = await partidas.listarDaRodada(dados.temporadaId, rodada);
  if (daRodada.length === 0) {
    throw new Error(`Nenhuma partida agendada na fase ${dados.indiceFase + 1} da copa.`);
  }
  const totalDeFases = config.formatosPorFase.length;

  // Reconstrói a chave desta fase para saber confrontos e byes na ordem certa.
  let faseAtual: FaseEliminatoria;
  if (dados.indiceFase === 0) {
    faseAtual = montarPrimeiraFase(
      dados.participantesOrdenados,
      config.formatosPorFase[0] ?? "jogo-unico",
      opcoesDe(config),
    ).fase;
  } else {
    // Fases seguintes são reconstruídas a partir dos resultados já gravados
    // das fases anteriores? Não: quem chama guarda os vencedores e monta a
    // fase com `montarFaseSeguinte` — aqui aceitamos a fase já agendada e
    // agrupamos suas partidas por par de clubes.
    const porPar = new Map<string, typeof daRodada>();
    for (const partida of daRodada) {
      const chave = [partida.mandanteId, partida.visitanteId].sort((a, b) => a - b).join("-");
      porPar.set(chave, [...(porPar.get(chave) ?? []), partida]);
    }
    faseAtual = {
      indice: dados.indiceFase,
      nome: daRodada[0]?.data ?? "",
      confrontos: [...porPar.values()].map((jogos, indice) => ({
        id: `f${dados.indiceFase}-c${indice}`,
        casaId: jogos[0]!.mandanteId,
        foraId: jogos[0]!.visitanteId,
        bye: false,
        jogos: jogos.map((j) => ({ casaId: j.mandanteId, foraId: j.visitanteId })),
      })),
    };
  }

  const vencedores: number[] = [];
  let pendenteDoTreinador = false;

  for (const confronto of faseAtual.confrontos) {
    if (confronto.bye) {
      vencedores.push(confronto.casaId);
      continue;
    }
    const jogosDeste = daRodada.filter(
      (p) =>
        (p.mandanteId === confronto.casaId && p.visitanteId === confronto.foraId) ||
        (p.mandanteId === confronto.foraId && p.visitanteId === confronto.casaId),
    );
    if (
      dados.clubeDoTreinador !== null &&
      (confronto.casaId === dados.clubeDoTreinador || confronto.foraId === dados.clubeDoTreinador)
    ) {
      pendenteDoTreinador = true;
      continue;
    }

    const resultados: {
      mandanteId: number;
      visitanteId: number;
      golsMandante: number;
      golsVisitante: number;
    }[] = [];
    for (const partida of [...jogosDeste].sort((a, b) => a.id - b.id)) {
      if (partida.status === "FINALIZADA") {
        resultados.push({
          mandanteId: partida.mandanteId,
          visitanteId: partida.visitanteId,
          golsMandante: partida.golsMandante ?? 0,
          golsVisitante: partida.golsVisitante ?? 0,
        });
        continue;
      }
      const escalacaoCasa = await escalacaoDoClube(partida.mandanteId);
      const escalacaoFora = await escalacaoDoClube(partida.visitanteId);
      const seed = sementeDaPartida(partida.id);
      const resultado = simularPartidaRapida(escalacaoCasa, escalacaoFora, seed);
      await partidas.registrarResultado(
        partida.id,
        resultadoParaGravar(resultado, partida.mandanteId, partida.visitanteId, seed),
      );
      await lancarFinancasDaPartida(await obterBanco(), {
        ...partida,
        golsMandante: resultado.placar.casa,
        golsVisitante: resultado.placar.fora,
        seed,
        status: "FINALIZADA",
      });
      resultados.push({
        mandanteId: partida.mandanteId,
        visitanteId: partida.visitanteId,
        golsMandante: resultado.placar.casa,
        golsVisitante: resultado.placar.fora,
      });
    }

    const visitanteId = confronto.foraId;
    if (visitanteId === null) continue;
    const escalacaoA = await escalacaoDoClube(confronto.casaId);
    const escalacaoB = await escalacaoDoClube(visitanteId);
    const vencedor = decidirConfrontoEliminatorio(
      confronto,
      resultados,
      forcaMediaDoElenco([...escalacaoA.titulares, ...escalacaoA.reservas]) * 10,
      forcaMediaDoElenco([...escalacaoB.titulares, ...escalacaoB.reservas]) * 10,
      new Aleatorio(dados.seedBase + confronto.casaId * 31 + visitanteId),
    );
    vencedores.push(vencedor);
  }

  if (pendenteDoTreinador) {
    return { vencedores, campeao: null };
  }

  const ehUltimaFase = dados.indiceFase >= totalDeFases - 1;
  if (ehUltimaFase) {
    return { vencedores, campeao: vencedores[0] ?? null };
  }

  const proxima = montarFaseSeguinte(
    vencedores,
    config.formatosPorFase[dados.indiceFase + 1] ?? "jogo-unico",
    dados.indiceFase,
    totalDeFases,
    opcoesDe(config),
  );
  if (proxima) {
    const proximas = partidasDaFase(proxima, rodada + 1, config);
    if (proximas.length > 0) {
      await partidas.inserirCalendario(dados.temporadaId, proximas);
    }
  }
  return { vencedores, campeao: null };
}
