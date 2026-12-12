import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { calcularPosicoes } from "./posicionamento";

/** CASA: ids 0 a 10. FORA: ids 100 a 110 (100 goleiro, 108 a 110 ataque), todos com OVR igual. */
const escalacoes = { CASA: escalar(() => 70, 1, 0), FORA: escalar(() => 70, 2, 100) };
const registro = { posse: "CASA", zona: "MEIO", jogadorComBolaId: 5 } as const;

describe("calcularPosicoes com expulsos", () => {
  it("sem expulsos, posiciona os 22 jogadores", () => {
    expect(calcularPosicoes(registro, escalacoes).jogadores).toHaveLength(22);
  });

  it("o expulso não aparece no campo", () => {
    const { jogadores } = calcularPosicoes(registro, escalacoes, new Set([105]));
    expect(jogadores).toHaveLength(21);
    expect(jogadores.map((j) => j.id)).not.toContain(105);
  });

  it("o substituto escolhido do goleiro expulso assume a posição do gol", () => {
    const antes = calcularPosicoes(registro, escalacoes).jogadores.find((j) => j.id === 100);
    const depois = calcularPosicoes(registro, escalacoes, new Set([100]), {
      FORA: { jogadorId: 108 },
    }).jogadores.find((j) => j.id === 108);
    expect(depois?.x).toBe(antes?.x);
    expect(depois?.y).toBe(antes?.y);
  });

  it("falha se quem está com a bola foi expulso", () => {
    expect(() =>
      calcularPosicoes({ ...registro, jogadorComBolaId: 5 }, escalacoes, new Set([5])),
    ).toThrow();
  });
});
