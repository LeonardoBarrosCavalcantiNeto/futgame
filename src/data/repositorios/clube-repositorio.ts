import type { Banco } from "../banco";
import { getDb } from "../db";
import type { Clube, NovoClube } from "../../core/modelos/clube";

interface LinhaClube {
  id: number;
  nome: string;
  sigla: string;
  cor_primaria: string;
  cor_secundaria: string;
  reputacao: number;
  orcamento_transferencias: number;
  codigo: string | null;
  pais_id: string | null;
  cidade: string | null;
  estadio_id: string | null;
}

function paraClube(linha: LinhaClube): Clube {
  return {
    id: linha.id,
    nome: linha.nome,
    sigla: linha.sigla,
    corPrimaria: linha.cor_primaria,
    corSecundaria: linha.cor_secundaria,
    reputacao: linha.reputacao,
    orcamentoTransferencias: linha.orcamento_transferencias,
    codigo: linha.codigo,
    paisId: linha.pais_id,
    cidade: linha.cidade,
    estadioId: linha.estadio_id,
  };
}

export const clubeRepositorio = {
  async listar(banco?: Banco): Promise<Clube[]> {
    const db = banco ?? (await getDb());
    const linhas = await db.select<LinhaClube[]>("SELECT * FROM clubes ORDER BY nome");
    return linhas.map(paraClube);
  },

  async buscarPorId(id: number, banco?: Banco): Promise<Clube | null> {
    const db = banco ?? (await getDb());
    const linhas = await db.select<LinhaClube[]>("SELECT * FROM clubes WHERE id = $1", [id]);
    return linhas[0] ? paraClube(linhas[0]) : null;
  },

  /** Busca pelo código externo do pack (8.1); null se não houver. */
  async buscarPorCodigo(codigo: string, banco?: Banco): Promise<Clube | null> {
    const db = banco ?? (await getDb());
    const linhas = await db.select<LinhaClube[]>("SELECT * FROM clubes WHERE codigo = $1", [
      codigo,
    ]);
    return linhas[0] ? paraClube(linhas[0]) : null;
  },

  async inserir(clube: NovoClube, banco?: Banco): Promise<number> {
    const db = banco ?? (await getDb());
    const resultado = await db.execute(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, orcamento_transferencias, codigo, pais_id, cidade, estadio_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        clube.nome,
        clube.sigla,
        clube.corPrimaria,
        clube.corSecundaria,
        clube.reputacao,
        clube.orcamentoTransferencias,
        clube.codigo ?? null,
        clube.paisId ?? null,
        clube.cidade ?? null,
        clube.estadioId ?? null,
      ],
    );
    return resultado.lastInsertId as number;
  },

  /** Debita `valor` do orçamento de transferências; lança erro se faltar saldo. */
  async debitarOrcamento(clubeId: number, valor: number, banco?: Banco): Promise<void> {
    if (!Number.isFinite(valor) || valor < 0) {
      throw new Error(`Valor inválido para débito: ${valor}.`);
    }
    const db = banco ?? (await getDb());
    const resultado = await db.execute(
      `UPDATE clubes SET orcamento_transferencias = orcamento_transferencias - $1
       WHERE id = $2 AND orcamento_transferencias >= $1`,
      [valor, clubeId],
    );
    if (resultado.rowsAffected === 0) {
      throw new Error(`Orçamento insuficiente para pagar ${valor} (clube ${clubeId}).`);
    }
  },

  /** Credita `valor` no orçamento de transferências. */
  async creditarOrcamento(clubeId: number, valor: number, banco?: Banco): Promise<void> {
    if (!Number.isFinite(valor) || valor < 0) {
      throw new Error(`Valor inválido para crédito: ${valor}.`);
    }
    const db = banco ?? (await getDb());
    await db.execute(
      "UPDATE clubes SET orcamento_transferencias = orcamento_transferencias + $1 WHERE id = $2",
      [valor, clubeId],
    );
  },
};
