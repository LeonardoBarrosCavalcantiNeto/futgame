import { describe, expect, it } from "vitest";
import type { LinhaClassificacao } from "../core/competicoes/classificacao";
import type { Competicao } from "../core/modelos/competicao";
import { calcularMovimentacoes } from "./acesso-rebaixamento";

function competicao(id: number, nome: string, nivel: number): Competicao {
  return { id, nome, tipo: "LIGA", nivel };
}

function linha(posicao: number, clubeId: number): LinhaClassificacao {
  return {
    posicao,
    clubeId,
    jogos: 0,
    vitorias: 0,
    empates: 0,
    derrotas: 0,
    golsPro: 0,
    golsContra: 0,
    saldo: 0,
    pontos: 0,
  };
}

function classificacao(clubeIds: readonly number[]): LinhaClassificacao[] {
  return clubeIds.map((clubeId, indice) => linha(indice + 1, clubeId));
}

const serieA = competicao(1, "Série A", 1);
const serieB = competicao(2, "Série B", 2);

describe("calcularMovimentacoes", () => {
  it("4 últimos da A descem e 4 primeiros da B sobem (20 clubes)", () => {
    const idsA = Array.from({ length: 20 }, (_, i) => i + 1);
    const idsB = Array.from({ length: 20 }, (_, i) => i + 21);

    const movimentacoes = calcularMovimentacoes([
      { competicao: serieA, classificacao: classificacao(idsA) },
      { competicao: serieB, classificacao: classificacao(idsB) },
    ]);

    expect(movimentacoes).toHaveLength(8);
    const descem = movimentacoes.filter((m) => m.origemId === serieA.id);
    const sobem = movimentacoes.filter((m) => m.origemId === serieB.id);
    expect(descem.map((m) => m.clubeId)).toEqual([17, 18, 19, 20]);
    expect(descem.every((m) => m.destinoId === serieB.id)).toBe(true);
    expect(sobem.map((m) => m.clubeId)).toEqual([21, 22, 23, 24]);
    expect(sobem.every((m) => m.destinoId === serieA.id)).toBe(true);
  });

  it("liga única: ninguém sobe nem desce", () => {
    const movimentacoes = calcularMovimentacoes([
      { competicao: serieA, classificacao: classificacao([1, 2, 3, 4, 5, 6, 7, 8]) },
    ]);

    expect(movimentacoes).toEqual([]);
  });

  it("cota maior que a liga: não movimenta", () => {
    const movimentacoes = calcularMovimentacoes(
      [
        { competicao: serieA, classificacao: classificacao([1, 2, 3]) },
        { competicao: serieB, classificacao: classificacao([4, 5, 6]) },
      ],
      4,
    );

    expect(movimentacoes).toEqual([]);
  });

  it("recusa cota inválida", () => {
    expect(() => calcularMovimentacoes([], 0)).toThrow();
    expect(() => calcularMovimentacoes([], 1.5)).toThrow();
  });
});
