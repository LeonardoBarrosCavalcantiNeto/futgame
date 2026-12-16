import { describe, expect, it } from "vitest";
import type { ResultadoJogo } from "./classificacao";
import {
  chaveDeEnfrentamento,
  classificacaoSuica,
  enfrentadosDosJogos,
  parearRodadaSuica,
} from "./suico";

describe("sistema suíço", () => {
  it("rodada 1 pareia por semente e ninguém repete na rodada 2", () => {
    const rodada1 = parearRodadaSuica([1, 2, 3, 4, 5, 6, 7, 8], new Set());
    expect(rodada1.map((j) => [j.casa, j.fora])).toEqual([
      [1, 2],
      [3, 4],
      [5, 6],
      [7, 8],
    ]);

    const resultados1: ResultadoJogo[] = rodada1.map((j) => ({
      casa: j.casa,
      fora: j.fora,
      golsCasa: 2,
      golsFora: 0,
    }));
    const tabela = classificacaoSuica([1, 2, 3, 4, 5, 6, 7, 8], resultados1);
    const ordem = tabela.map((l) => l.clubeId);
    // Vencedores (1,3,5,7) primeiro, depois os perdedores (2,4,6,8) por saldo/id.
    const rodada2 = parearRodadaSuica(ordem, enfrentadosDosJogos(resultados1));

    const pares1 = new Set(resultados1.map((j) => chaveDeEnfrentamento(j.casa, j.fora)));
    for (const jogo of rodada2) {
      expect(pares1.has(chaveDeEnfrentamento(jogo.casa, jogo.fora))).toBe(false);
    }
    // Os quatro líderes se enfrentam entre si (campanhas iguais).
    const primeira = rodada2[0]!;
    expect([primeira.casa, primeira.fora].every((id) => [1, 3, 5, 7].includes(id))).toBe(true);
    expect(new Set(rodada2.flatMap((j) => [j.casa, j.fora])).size).toBe(8);
  });

  it("dá o mando a quem menos jogou em casa", () => {
    const mandos = new Map([[1, { casa: 3, fora: 0 }]]);
    const rodada = parearRodadaSuica([1, 2], new Set(), mandos);
    expect(rodada).toEqual([{ casa: 2, fora: 1 }]);
  });

  it("sem adversário novo disponível, repete o primeiro restante", () => {
    const ja = new Set(["1-2", "1-3", "1-4"]);
    const rodada = parearRodadaSuica([1, 2, 3, 4], ja);
    expect(rodada).toHaveLength(2);
    expect(rodada[0]).toEqual(expect.objectContaining({ casa: 1, fora: 2 }));
  });

  it("rejeita número ímpar de participantes", () => {
    expect(() => parearRodadaSuica([1, 2, 3], new Set())).toThrow(/par de participantes/);
  });
});
