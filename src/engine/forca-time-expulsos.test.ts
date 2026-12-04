import { describe, expect, it } from "vitest";
import { criarJogador, escalar } from "./auxiliares-teste";
import { calcularForca, PENALIDADE_POR_AUSENTE } from "./forca-time";
import type { Escalacao } from "./tipos-partida";

/** 4-3-3, ids 100 a 110: 100 goleiro, 101 a 104 defesa, 105 a 107 meio, 108 a 110 ataque. */
function escalacaoComValores(valores: Record<number, number>): Escalacao {
  const base = escalar(() => 70, 2, 100);
  return {
    ...base,
    titulares: base.titulares.map((j) => {
      const valor = valores[j.id];
      return valor === undefined ? j : criarJogador(j.id, j.posicao, valor);
    }),
  };
}

describe("calcularForca com expulsos", () => {
  it("sem expulsos, o argumento é opcional e o resultado é o mesmo", () => {
    const escalacao = escalacaoComValores({ 108: 90 });
    expect(calcularForca(escalacao, new Set())).toEqual(calcularForca(escalacao));
  });

  it("expulsar o melhor atacante derruba a força do ataque", () => {
    const escalacao = escalacaoComValores({ 108: 90 });
    const antes = calcularForca(escalacao);
    const depois = calcularForca(escalacao, new Set([108]));
    expect(depois.ataque).toBeLessThan(antes.ataque);
    expect(depois.ataque).toBeCloseTo(70 * (1 - PENALIDADE_POR_AUSENTE / 3));
  });

  it("expulsar um atacante não muda os outros setores", () => {
    const escalacao = escalacaoComValores({ 108: 90 });
    const antes = calcularForca(escalacao);
    const depois = calcularForca(escalacao, new Set([108]));
    expect(depois.goleiro).toBe(antes.goleiro);
    expect(depois.defesa).toBe(antes.defesa);
    expect(depois.meio).toBe(antes.meio);
  });

  it("sem ninguém no setor, a força do setor é 0", () => {
    const depois = calcularForca(escalacaoComValores({}), new Set([108, 109, 110]));
    expect(depois.ataque).toBe(0);
  });

  it("com o goleiro expulso, o atacante mais fraco vai para o gol e sai do ataque", () => {
    const escalacao = escalacaoComValores({ 108: 90, 109: 90, 110: 70 });
    const depois = calcularForca(escalacao, new Set([100]));
    expect(depois.ataque).toBeCloseTo(90 * (1 - PENALIDADE_POR_AUSENTE / 3));
    expect(depois.goleiro).toBeCloseTo(70);
  });
});
