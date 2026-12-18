import { datasDaCopa, type FaseDaCopa } from "../core/copa/chaveamento";
import { quantidadeDeRodadas } from "../core/competicoes/eliminatorias";
import type { ConfiguracaoDeCopa } from "./servico-copa-generica";

/**
 * Configuração da Copa do Brasil no sistema genérico (task 7.6/7.8):
 * 40 participantes (Série A + Série B) entram por mérito — a Série A como
 * primeiras sementes, recebendo byes até a chave fechar em potência de
 * dois (a matemática fecha: 40 → chave de 64 com 24 byes → 32 clubes na
 * rodada decisiva). Fases: preliminar em jogo único, da rodada de 32 em
 * diante ida e volta, final única em campo neutro — lidas das datas reais
 * de `datasDaCopa`, sem inventar formato novo.
 */
export interface DadosDaCopaGenerica {
  config: ConfiguracaoDeCopa;
  participantesOrdenados: number[];
  totalDeFases: number;
}

const FASES_DA_COPA: readonly FaseDaCopa[] = ["primeira", "oitavas", "quartas", "semis", "final"];

/**
 * Ordem de mérito para a entrada escalonada: clubes da Série A primeiro
 * (na ordem dada), depois os da Série B. Com menos ligas, usa o que houver.
 */
export function ordemDeEntradaDaCopa(clubesPorNivel: readonly (readonly number[])[]): number[] {
  return clubesPorNivel.flatMap((clubes) => [...clubes]);
}

/** Configuração completa da Copa para um ano, dado o número de participantes. */
export function configuracaoDaCopaDoAno(
  ano: number,
  totalParticipantes: number,
): ConfiguracaoDeCopa {
  const totalDeFases = quantidadeDeRodadas(totalParticipantes);
  const datas = datasDaCopa(ano);
  // Mapeia as fases genéricas sobre as datas reais: a primeira fase usa as
  // datas da "primeira"; as demais, oitavas/quartas/semis/final pela ordem.
  const datasPorFase: string[][] = [];
  for (let fase = 0; fase < totalDeFases; fase++) {
    const faseReal = FASES_DA_COPA[Math.min(fase, FASES_DA_COPA.length - 1)]!;
    datasPorFase.push([...datas[faseReal]]);
  }
  return {
    // Preliminar/de entrada em jogo único; rodadas seguintes ida e volta; final única.
    formatosPorFase: Array.from({ length: totalDeFases }, (_, indice) =>
      indice === 0 || indice === totalDeFases - 1 ? "jogo-unico" : "ida-volta",
    ) as ConfiguracaoDeCopa["formatosPorFase"],
    campoNeutroNaFinal: true,
    datasPorFase,
  };
}
