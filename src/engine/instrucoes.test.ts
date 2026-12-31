import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { calcularPosicoes } from "./posicionamento";
import { desvioDaInstrucao, DESVIO_DA_INSTRUCAO } from "./instrucoes";

const ESCALACOES = { CASA: escalar(() => 70, 1, 0), FORA: escalar(() => 70, 2, 100) };
const REGISTRO = { posse: "CASA" as const, zona: "MEIO" as const, jogadorComBolaId: 6 };

describe("instruções individuais (9.17)", () => {
  it("desvio da instrução: adiantado sobe, segurado desce, sem instrução é 0", () => {
    expect(desvioDaInstrucao(undefined)).toBe(0);
    expect(desvioDaInstrucao("adiantado")).toBe(DESVIO_DA_INSTRUCAO);
    expect(desvioDaInstrucao("segurado")).toBe(-DESVIO_DA_INSTRUCAO);
  });

  it("adiantado empurra o jogador para o ataque; segurado, para trás", () => {
    const base = calcularPosicoes(REGISTRO, ESCALACOES);
    const adiantado = calcularPosicoes(
      REGISTRO,
      ESCALACOES,
      undefined,
      undefined,
      undefined,
      new Map([[8, "adiantado" as const]]),
    );
    const segurado = calcularPosicoes(
      REGISTRO,
      ESCALACOES,
      undefined,
      undefined,
      undefined,
      new Map([[8, "segurado" as const]]),
    );

    const noBase = base.jogadores.find((j) => j.id === 8)!;
    const noAdiantado = adiantado.jogadores.find((j) => j.id === 8)!;
    const noSegurado = segurado.jogadores.find((j) => j.id === 8)!;

    // CASA ataca para x crescente.
    expect(noAdiantado.x).toBeGreaterThan(noBase.x);
    expect(noSegurado.x).toBeLessThan(noBase.x);
    expect(noAdiantado.y).toBe(noBase.y);
  });

  it("lado FORA espelha: adiantado anda para x menor (ataque dele)", () => {
    const base = calcularPosicoes(REGISTRO, ESCALACOES);
    const adiantado = calcularPosicoes(
      REGISTRO,
      ESCALACOES,
      undefined,
      undefined,
      undefined,
      new Map([[108, "adiantado" as const]]),
    );

    const noBase = base.jogadores.find((j) => j.id === 108)!;
    const noAdiantado = adiantado.jogadores.find((j) => j.id === 108)!;
    expect(noAdiantado.x).toBeLessThan(noBase.x);
  });

  it("instrução não muda a bola nem os outros jogadores", () => {
    const base = calcularPosicoes(REGISTRO, ESCALACOES);
    const comInstrucao = calcularPosicoes(
      REGISTRO,
      ESCALACOES,
      undefined,
      undefined,
      undefined,
      new Map([[8, "adiantado" as const]]),
    );

    expect(comInstrucao.bola).toEqual(base.bola);
    expect(comInstrucao.jogadores.filter((j) => j.id !== 8).map((j) => [j.id, j.x, j.y])).toEqual(
      base.jogadores.filter((j) => j.id !== 8).map((j) => [j.id, j.x, j.y]),
    );
  });
});
