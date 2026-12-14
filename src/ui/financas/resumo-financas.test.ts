import { describe, expect, it } from "vitest";
import type { LancamentoFinanca } from "../../data/repositorios/financa-repositorio";
import { montarResumoFinancas } from "./resumo-financas";

function lancamento(parcial: Partial<LancamentoFinanca>): LancamentoFinanca {
  return {
    id: 1,
    clubeId: 1,
    data: "2027-01-01",
    tipo: "RECEITA",
    categoria: "BILHETERIA",
    valor: 1000,
    descricao: null,
    ...parcial,
  };
}

describe("montarResumoFinancas", () => {
  it("soma totais, saldo e separa por categoria", () => {
    const resumo = montarResumoFinancas([
      lancamento({ tipo: "RECEITA", categoria: "BILHETERIA", valor: 80000 }),
      lancamento({ tipo: "RECEITA", categoria: "PATROCINIO", valor: 50000 }),
      lancamento({ tipo: "DESPESA", categoria: "SALARIO", valor: 30000 }),
      lancamento({ tipo: "DESPESA", categoria: "OPERACIONAL", valor: 15000 }),
    ]);

    expect(resumo.totalReceitas).toBe(130000);
    expect(resumo.totalDespesas).toBe(45000);
    expect(resumo.saldo).toBe(85000);
    expect(resumo.porCategoria).toHaveLength(4);
    expect(resumo.porCategoria.find((r) => r.categoria === "SALARIO")).toMatchObject({
      rotulo: "Salários",
      despesas: 30000,
      saldo: -30000,
    });
  });

  it("sem lançamentos: saldo zero e nenhuma categoria", () => {
    const resumo = montarResumoFinancas([]);
    expect(resumo.saldo).toBe(0);
    expect(resumo.porCategoria).toEqual([]);
  });
});
