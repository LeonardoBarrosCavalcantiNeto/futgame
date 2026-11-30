import { describe, expect, it } from "vitest";
import { avancarTempo, SALTO_MAXIMO_MS } from "./relogio";

describe("avancarTempo", () => {
  it("soma o tempo real vezes a velocidade", () => {
    expect(avancarTempo(1000, 16, 1, false, 540000)).toBe(1016);
    expect(avancarTempo(1000, 16, 2, false, 540000)).toBe(1032);
    expect(avancarTempo(1000, 16, 4, false, 540000)).toBe(1064);
  });

  it("não avança quando está pausado", () => {
    expect(avancarTempo(1000, 16, 4, true, 540000)).toBe(1000);
  });

  it("mantém o tempo acumulado ao trocar de velocidade", () => {
    let tempo = 0;
    for (let i = 0; i < 10; i++) tempo = avancarTempo(tempo, 16, 1, false, 540000);
    const antes = tempo;
    tempo = avancarTempo(tempo, 16, 4, false, 540000);
    expect(tempo).toBe(antes + 64);
  });

  it("não passa da duração da partida", () => {
    expect(avancarTempo(539990, 16, 4, false, 540000)).toBe(540000);
  });

  it("corta saltos grandes e ignora intervalos negativos", () => {
    expect(avancarTempo(0, 5000, 1, false, 540000)).toBe(SALTO_MAXIMO_MS);
    expect(avancarTempo(500, -30, 1, false, 540000)).toBe(500);
  });
});
