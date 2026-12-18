import type { Banco } from "../banco";
import type { Pack } from "../../core/pack/schema-pack";

export interface PackAplicado {
  id: string;
  versao: string;
  nome: string;
  checksum: string | null;
  aplicadoEm: string;
}

/**
 * Registro do pack aplicado no slot (Marco 8, 8.1): qual manifesto/versão
 * gerou a carreira. Packs formato 1/2 antigos, sem manifesto, não registram
 * nada — a coluna `versao_schema` do save continua o marcador legado.
 */
export function criarPackRepositorio(obterBanco: () => Promise<Banco>) {
  return {
    /** Registra (ou re-registra, idempotente por id) o manifesto do pack. */
    async registrar(pack: Pack, aplicadoEm: string): Promise<void> {
      const db = await obterBanco();
      if (!pack.manifesto) return;
      await db.execute(
        `INSERT OR REPLACE INTO packs_aplicados (id, versao, nome, checksum, aplicado_em)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          pack.manifesto.id,
          pack.manifesto.versao,
          pack.manifesto.nome,
          pack.manifesto.checksum ?? null,
          aplicadoEm,
        ],
      );
    },

    async listar(): Promise<PackAplicado[]> {
      const db = await obterBanco();
      return db.select<PackAplicado[]>(
        `SELECT id, versao, nome, checksum, aplicado_em AS aplicadoEm
         FROM packs_aplicados ORDER BY aplicado_em`,
      );
    },

    async buscarPorId(id: string): Promise<PackAplicado | null> {
      const db = await obterBanco();
      const linhas = await db.select<PackAplicado[]>(
        `SELECT id, versao, nome, checksum, aplicado_em AS aplicadoEm
         FROM packs_aplicados WHERE id = $1`,
        [id],
      );
      return linhas[0] ?? null;
    },
  };
}
