import { describe, expect, it } from "vitest";
import { Aleatorio } from "../aleatorio";
import { gerarJovens, IDADE_MAXIMA_BASE, IDADE_MINIMA_BASE, JOVENS_POR_TEMPORADA } from "./jovens";

describe("jovens da base (9.18)", () => {
  it("gera 2 jovens por temporada, 15–18 anos, origem gerado", () => {
    const nomes = new Set<string>();
    const jovens = gerarJovens(2028, 1, 70, new Aleatorio(42), nomes);

    expect(jovens).toHaveLength(JOVENS_POR_TEMPORADA);
    for (const jovem of jovens) {
      expect(jovem.origem).toBe("gerado");
      expect(jovem.nacionalidade).toBe("Brasil");
      const idade = 2028 - Number(jovem.dataNascimento.slice(0, 4));
      expect(idade).toBeGreaterThanOrEqual(IDADE_MINIMA_BASE);
      expect(idade).toBeLessThanOrEqual(IDADE_MAXIMA_BASE);
      expect(jovem.potencial).toBeGreaterThanOrEqual(0);
      expect(jovem.potencial).toBeLessThanOrEqual(99);
      const atributos = jovem.atributos as unknown as Record<string, number>;
      expect(Object.keys(atributos).length).toBeGreaterThanOrEqual(6);
    }
    expect(nomes.size).toBe(JOVENS_POR_TEMPORADA);
  });

  it("é determinístico pela seed", () => {
    const a = gerarJovens(2028, 7, 65, new Aleatorio(7), new Set());
    const b = gerarJovens(2028, 7, 65, new Aleatorio(7), new Set());
    expect(a).toEqual(b);
  });

  it("clube maior tende a gerar base mais forte (média de potencial)", () => {
    const media = (reputacao: number) => {
      let soma = 0;
      for (let seed = 1; seed <= 30; seed++) {
        const jovens = gerarJovens(2028, 1, reputacao, new Aleatorio(seed), new Set());
        soma += jovens.reduce((total, j) => total + j.potencial, 0) / jovens.length;
      }
      return soma / 30;
    };
    expect(media(85)).toBeGreaterThan(media(40));
  });
});
