import { simularPartida } from "./partida";
import type { Escalacao, ResultadoPartida } from "./tipos-partida";

/** Resultado enxuto: sem os ticks, que só a encenação 2D usa. */
export type ResultadoRapido = Omit<ResultadoPartida, "ticks">;

export interface JogoParaSimular {
  casa: Escalacao;
  fora: Escalacao;
  seed: number;
}

/** Mesma simulação da partida em 2D (mesma seed, mesmo resultado), sem guardar os ticks. */
export function simularPartidaRapida(
  casa: Escalacao,
  fora: Escalacao,
  seed: number,
  taticas?: { CASA?: import("./tatica").Tatica; FORA?: import("./tatica").Tatica },
  ajustarNoIntervalo = false,
  moral?: { CASA?: ReadonlyMap<number, number>; FORA?: ReadonlyMap<number, number> },
  fadiga?: { CASA?: ReadonlyMap<number, number>; FORA?: ReadonlyMap<number, number> },
): ResultadoRapido {
  const { placar, eventos, estatisticas } = simularPartida(
    casa,
    fora,
    seed,
    {},
    {},
    taticas ?? {},
    ajustarNoIntervalo,
    moral ?? {},
    fadiga ?? {},
  );
  return { placar, eventos, estatisticas };
}

export function simularRodadaRapida(jogos: readonly JogoParaSimular[]): ResultadoRapido[] {
  return jogos.map((jogo) => simularPartidaRapida(jogo.casa, jogo.fora, jogo.seed));
}
