import type { Banco } from "../banco";

/** Título de uma competição numa temporada (o campeão, 8.2B-4). */
export interface Titulo {
  clubeId: number;
  competicaoId: number;
  temporadaId: number;
  competicaoNome: string;
  ano: number;
}

/**
 * Títulos por competição/temporada (migração 015): registro persistido do
 * campeão — liga gravado na virada, copa na final. É a fonte do histórico de
 * títulos do clube; posições da tabela ficam nas partidas da temporada.
 */
export function criarTituloRepositorio(obterBanco: () => Promise<Banco>) {
  return {
    /**
     * Registra o campeão. Idempotente por PK (competição, temporada):
     * re-registrar (re-retomada da virada, re-final da copa) não duplica.
     */
    async registrar(
      clubeId: number,
      competicaoId: number,
      temporadaId: number,
      banco?: Banco,
    ): Promise<void> {
      const db = banco ?? (await obterBanco());
      await db.execute(
        `INSERT OR IGNORE INTO titulos (clube_id, competicao_id, temporada_id)
         VALUES ($1, $2, $3)`,
        [clubeId, competicaoId, temporadaId],
      );
    },

    /** Títulos do clube, do mais recente para o mais antigo. */
    async listarDoClube(clubeId: number, banco?: Banco): Promise<Titulo[]> {
      const db = banco ?? (await obterBanco());
      return db.select<Titulo[]>(
        `SELECT ti.clube_id AS clubeId, ti.competicao_id AS competicaoId,
                ti.temporada_id AS temporadaId, c.nome AS competicaoNome, t.ano
         FROM titulos ti
         JOIN competicoes c ON c.id = ti.competicao_id
         JOIN temporadas t ON t.id = ti.temporada_id
         WHERE ti.clube_id = $1
         ORDER BY t.ano DESC, c.id`,
        [clubeId],
      );
    },
  };
}
