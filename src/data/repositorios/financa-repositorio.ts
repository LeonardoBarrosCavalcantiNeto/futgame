import type { Banco } from "../banco";
import { getDb } from "../db";

export type CategoriaFinanca =
  | "BILHETERIA"
  | "PATROCINIO"
  | "PREMIACAO"
  | "SALARIO"
  | "TRANSFERENCIA"
  | "OPERACIONAL"
  | "ESTADIO";

export interface LancamentoFinanca {
  id: number;
  clubeId: number;
  data: string;
  tipo: "RECEITA" | "DESPESA";
  categoria: CategoriaFinanca;
  valor: number;
  descricao: string | null;
}

interface LinhaFinanca {
  id: number;
  clube_id: number;
  data: string;
  tipo: "RECEITA" | "DESPESA";
  categoria: CategoriaFinanca;
  valor: number;
  descricao: string | null;
}

function paraLancamento(linha: LinhaFinanca): LancamentoFinanca {
  return {
    id: linha.id,
    clubeId: linha.clube_id,
    data: linha.data,
    tipo: linha.tipo,
    categoria: linha.categoria,
    valor: linha.valor,
    descricao: linha.descricao,
  };
}

/** Repositório de finanças (lançamentos por clube). */
export function criarFinancaRepositorio(obterBanco: () => Promise<Banco>) {
  async function lancar(dados: {
    clubeId: number;
    data: string;
    tipo: "RECEITA" | "DESPESA";
    categoria: CategoriaFinanca;
    valor: number;
    descricao: string;
  }): Promise<number> {
    if (dados.valor < 0) throw new Error("Valor de lançamento não pode ser negativo.");
    const banco = await obterBanco();
    const resultado = await banco.execute(
      `INSERT INTO financas (clube_id, data, tipo, categoria, valor, descricao)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [dados.clubeId, dados.data, dados.tipo, dados.categoria, dados.valor, dados.descricao],
    );
    return resultado.lastInsertId as number;
  }

  async function listarDoClube(clubeId: number): Promise<LancamentoFinanca[]> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaFinanca[]>(
      `SELECT id, clube_id, data, tipo, categoria, valor, descricao
       FROM financas WHERE clube_id = $1 ORDER BY data, id`,
      [clubeId],
    );
    return linhas.map(paraLancamento);
  }

  /** Saldo (receitas − despesas) do clube. */
  async function saldoDoClube(clubeId: number): Promise<number> {
    const linhas = await listarDoClube(clubeId);
    return linhas.reduce(
      (total, linha) => total + (linha.tipo === "RECEITA" ? linha.valor : -linha.valor),
      0,
    );
  }

  return { lancar, listarDoClube, saldoDoClube };
}

export type FinancaRepositorio = ReturnType<typeof criarFinancaRepositorio>;

/** Finanças do slot ativo. */
export const financaDoJogo = criarFinancaRepositorio(getDb);
