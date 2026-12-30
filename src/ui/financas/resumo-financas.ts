import type {
  CategoriaFinanca,
  LancamentoFinanca,
} from "../../data/repositorios/financa-repositorio";

export const ROTULOS_CATEGORIA: Record<CategoriaFinanca, string> = {
  BILHETERIA: "Bilheteria",
  PATROCINIO: "Patrocínio",
  PREMIACAO: "Premiação",
  SALARIO: "Salários",
  TRANSFERENCIA: "Transferências",
  OPERACIONAL: "Operacional",
  ESTADIO: "Estádio",
};

export interface ResumoPorCategoria {
  categoria: CategoriaFinanca;
  rotulo: string;
  receitas: number;
  despesas: number;
  saldo: number;
}

export interface ResumoFinancas {
  saldo: number;
  totalReceitas: number;
  totalDespesas: number;
  porCategoria: ResumoPorCategoria[];
}

/** Totais e saldo por categoria a partir dos lançamentos do clube. */
export function montarResumoFinancas(lancamentos: readonly LancamentoFinanca[]): ResumoFinancas {
  const porCategoria = new Map<CategoriaFinanca, ResumoPorCategoria>();
  let totalReceitas = 0;
  let totalDespesas = 0;

  for (const categoria of Object.keys(ROTULOS_CATEGORIA) as CategoriaFinanca[]) {
    porCategoria.set(categoria, {
      categoria,
      rotulo: ROTULOS_CATEGORIA[categoria],
      receitas: 0,
      despesas: 0,
      saldo: 0,
    });
  }

  for (const lancamento of lancamentos) {
    const resumo = porCategoria.get(lancamento.categoria);
    if (!resumo) continue;
    if (lancamento.tipo === "RECEITA") {
      resumo.receitas += lancamento.valor;
      totalReceitas += lancamento.valor;
    } else {
      resumo.despesas += lancamento.valor;
      totalDespesas += lancamento.valor;
    }
    resumo.saldo = resumo.receitas - resumo.despesas;
  }

  return {
    saldo: totalReceitas - totalDespesas,
    totalReceitas,
    totalDespesas,
    porCategoria: [...porCategoria.values()].filter((r) => r.receitas > 0 || r.despesas > 0),
  };
}
