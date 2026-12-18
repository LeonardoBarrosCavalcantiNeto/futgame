import type { Banco } from "../banco";

export interface Participacao {
  clubeId: number;
  temporadaId: number;
  etapaId: string;
  grupoId: string | null;
}

/**
 * Participações reais por competição/temporada/etapa (tabela da migração 009,
 * sem consumidor fora dos testes até a 8.3). É o vínculo multi-competição do
 * clube (liga + copa + continental no mesmo ano) que passa a ser escrito na
 * abertura — `clubes.competicao_id` segue como atalho de leitura até a 8.2B.
 */
export function criarParticipacaoRepositorio(obterBanco: () => Promise<Banco>) {
  return {
    /**
     * Registra a participação do clube. Idempotente por PK (clube, temporada,
     * etapa): reabrir a temporada ou re-registrar não duplica.
     */
    async registrar(
      clubeId: number,
      temporadaId: number,
      etapaId: string,
      grupoId?: string | null,
      banco?: Banco,
    ): Promise<void> {
      const db = banco ?? (await obterBanco());
      await db.execute(
        `INSERT OR IGNORE INTO participacoes (clube_id, temporada_id, etapa_id, grupo_id)
         VALUES ($1, $2, $3, $4)`,
        [clubeId, temporadaId, etapaId, grupoId ?? null],
      );
    },

    async listarDaTemporada(temporadaId: number, banco?: Banco): Promise<Participacao[]> {
      const db = banco ?? (await obterBanco());
      return db.select<Participacao[]>(
        `SELECT clube_id AS clubeId, temporada_id AS temporadaId, etapa_id AS etapaId, grupo_id AS grupoId
         FROM participacoes WHERE temporada_id = $1 ORDER BY etapa_id, clube_id`,
        [temporadaId],
      );
    },

    /** Participações do clube na temporada (liga + copa + continental...). */
    async listarDoClube(
      clubeId: number,
      temporadaId: number,
      banco?: Banco,
    ): Promise<Participacao[]> {
      const db = banco ?? (await obterBanco());
      return db.select<Participacao[]>(
        `SELECT clube_id AS clubeId, temporada_id AS temporadaId, etapa_id AS etapaId, grupo_id AS grupoId
         FROM participacoes WHERE clube_id = $1 AND temporada_id = $2 ORDER BY etapa_id`,
        [clubeId, temporadaId],
      );
    },

    /**
     * Ids dos clubes participantes da temporada (8.3). Vazio quando a
     * temporada não tem participações (packs formato 1, legado) — quem chama
     * cai no atalho `clubes.competicao_id`.
     */
    async listarIdsDosClubes(temporadaId: number, banco?: Banco): Promise<number[]> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<{ id: number }[]>(
        "SELECT clube_id AS id FROM participacoes WHERE temporada_id = $1 ORDER BY clube_id",
        [temporadaId],
      );
      return linhas.map((linha) => linha.id);
    },
  };
}
