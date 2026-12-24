import { describe, expect, it } from "vitest";
import { configuracaoDaCopaNacional } from "./servico-copa-generica-config";

const ids = (inicio: number, quantidade: number) =>
  Array.from({ length: quantidade }, (_, i) => inicio + i);

describe("configuracaoDaCopaNacional (entrada tardia da 1ª divisão, 9.5)", () => {
  it("20 da entrada + 144 inferiores: preliminares 72/36/18/6 confrontos e chave de 32", () => {
    const config = configuracaoDaCopaNacional(2027, ids(1, 20), ids(21, 144));

    // Preliminares eliminam as divisões inferiores até restarem 12 (chave: 20+12=32).
    expect(config.entradaTardia?.confrontosPreliminares).toEqual([72, 36, 18, 6]);
    expect(config.entradaTardia?.fase).toBe(4); // chave principal começa na fase 5 (rodada 5)
    expect(config.entradaTardia?.clubes).toEqual(ids(1, 20));
    // Formatos: preliminares em jogo único; chave ida e volta, final única neutra.
    expect(config.formatosPorFase).toEqual([
      "jogo-unico",
      "jogo-unico",
      "jogo-unico",
      "jogo-unico",
      "ida-volta",
      "ida-volta",
      "ida-volta",
      "ida-volta",
      "jogo-unico",
    ]);
    expect(config.campoNeutroNaFinal).toBe(true);
    expect(config.datasPorFase).toHaveLength(9);
    expect(config.datasPorFase.every((datas) => datas.length > 0)).toBe(true);
  });

  it("inferiores insuficientes para fechar a chave é erro explícito", () => {
    // Entrada de 20 exige chave de 32 → 12 sobreviventes; só há 10 inferiores.
    expect(() => configuracaoDaCopaNacional(2027, ids(1, 20), ids(21, 10))).toThrow(
      /sobreviventes/,
    );
  });

  it("sem divisões inferiores, a entrada abre a chave direto (sem preliminares)", () => {
    const config = configuracaoDaCopaNacional(2027, ids(1, 20), []);

    expect(config.entradaTardia?.confrontosPreliminares).toEqual([]);
    expect(config.entradaTardia?.fase).toBe(0);
    expect(config.formatosPorFase).toHaveLength(5);
  });
});
