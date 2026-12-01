import { describe, expect, it } from "vitest";
import { avancarRelogio, avancarTempo, RELOGIO_INICIAL, SALTO_MAXIMO_MS } from "./relogio";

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

describe("avancarRelogio", () => {
  const parada = { tempoMs: 1000, esperaMs: 300 };

  it("para no intervalo e espera antes de continuar", () => {
    let estado = { ...RELOGIO_INICIAL, tempoMs: 990 };
    estado = avancarRelogio(estado, 16, 1, false, 5000, parada);
    expect(estado).toEqual({ tempoMs: 1000, esperaMs: 300, intervaloFeito: true });

    estado = avancarRelogio(estado, 16, 1, false, 5000, parada);
    expect(estado.tempoMs).toBe(1000);
    expect(estado.esperaMs).toBe(284);
  });

  it("retoma o jogo quando a espera acaba, sem parar de novo", () => {
    let estado = { tempoMs: 1000, esperaMs: 20, intervaloFeito: true };
    estado = avancarRelogio(estado, 16, 1, false, 5000, parada);
    expect(estado.esperaMs).toBe(4);
    estado = avancarRelogio(estado, 16, 1, false, 5000, parada);
    expect(estado.esperaMs).toBe(0);
    estado = avancarRelogio(estado, 16, 1, false, 5000, parada);
    expect(estado.tempoMs).toBe(1016);
    expect(estado.intervaloFeito).toBe(true);
  });

  it("encurta a espera nas velocidades maiores", () => {
    const estado = { tempoMs: 1000, esperaMs: 300, intervaloFeito: true };
    expect(avancarRelogio(estado, 16, 4, false, 5000, parada).esperaMs).toBe(236);
  });

  it("não conta a espera quando está pausado", () => {
    const estado = { tempoMs: 1000, esperaMs: 300, intervaloFeito: true };
    expect(avancarRelogio(estado, 16, 1, true, 5000, parada)).toEqual(estado);
  });

  it("funciona sem intervalo", () => {
    expect(avancarRelogio(RELOGIO_INICIAL, 16, 1, false, 5000, null).tempoMs).toBe(16);
  });
});
