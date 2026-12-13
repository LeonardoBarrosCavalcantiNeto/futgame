import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { simularPartida } from "./partida";
import { TATICA_PADRAO, type Tatica } from "./tatica";

const PARTIDAS = 600;
const TIMEOUT = 60000;

function mediaGols(
  taticaCasa: Tatica | undefined,
  taticaFora: Tatica | undefined,
): { casa: number; fora: number } {
  let casa = 0;
  let fora = 0;
  for (let i = 0; i < PARTIDAS; i++) {
    const resultado = simularPartida(
      escalar(() => 70, 1, 0),
      escalar(() => 70, 2, 100),
      i + 1,
      {},
      {},
      { CASA: taticaCasa, FORA: taticaFora },
    );
    casa += resultado.placar.casa;
    fora += resultado.placar.fora;
  }
  return { casa: casa / PARTIDAS, fora: fora / PARTIDAS };
}

describe("calibração da tática (lote)", () => {
  it(
    "padrão = sem tática; ofensiva marca mais e sofre mais; defensiva marca menos e sofre menos",
    () => {
      const sem = mediaGols(undefined, undefined);
      const padrao = mediaGols(TATICA_PADRAO, TATICA_PADRAO);
      expect(padrao).toEqual(sem);

      const ofensiva: Tatica = { mentalidade: "ofensiva", linhas: "adiantadas" };
      const defensiva: Tatica = { mentalidade: "defensiva", linhas: "recuadas" };

      const comOfensiva = mediaGols(ofensiva, undefined);
      console.log("Casa ofensiva x equilibrada:", comOfensiva, "sem:", sem);
      expect(comOfensiva.casa).toBeGreaterThan(sem.casa);
      expect(comOfensiva.fora).toBeGreaterThan(sem.fora);

      const comDefensiva = mediaGols(defensiva, undefined);
      console.log("Casa defensiva x equilibrada:", comDefensiva, "sem:", sem);
      expect(comDefensiva.casa).toBeLessThan(sem.casa);
      expect(comDefensiva.fora).toBeLessThan(sem.fora);
    },
    TIMEOUT,
  );
});
