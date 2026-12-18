import type { Banco } from "../banco";

export interface RegraAcessoRebaixamento {
  temporadaId: number;
  promovidosDiretos: number;
  rebaixadosDiretos: number;
  participantesPlayoffAcesso: number;
  participantesPlayoffPermanencia: number;
}

/**
 * Regras de acesso/rebaixamento congeladas por temporada (migração 009, sem
 * consumidor fora dos testes até a 8.3). A abertura materializa a partir do
 * regulamento da competição — cada temporada guarda o regulamento com que
 * nasceu, mesmo que a competição mude no ano seguinte.
 */
export function criarRegraAcessoRepositorio(obterBanco: () => Promise<Banco>) {
  return {
    /** Congela a regra da temporada. Idempotente por PK (temporada_id). */
    async materializar(regra: RegraAcessoRebaixamento, banco?: Banco): Promise<void> {
      const db = banco ?? (await obterBanco());
      await db.execute(
        `INSERT OR IGNORE INTO regras_acesso_rebaixamento
           (temporada_id, promovidos_diretos, rebaixados_diretos,
            participantes_playoff_acesso, participantes_playoff_permanencia)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          regra.temporadaId,
          regra.promovidosDiretos,
          regra.rebaixadosDiretos,
          regra.participantesPlayoffAcesso,
          regra.participantesPlayoffPermanencia,
        ],
      );
    },

    async buscar(temporadaId: number, banco?: Banco): Promise<RegraAcessoRebaixamento | null> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<RegraAcessoRebaixamento[]>(
        `SELECT temporada_id AS temporadaId, promovidos_diretos AS promovidosDiretos,
                rebaixados_diretos AS rebaixadosDiretos,
                participantes_playoff_acesso AS participantesPlayoffAcesso,
                participantes_playoff_permanencia AS participantesPlayoffPermanencia
         FROM regras_acesso_rebaixamento WHERE temporada_id = $1`,
        [temporadaId],
      );
      return linhas[0] ?? null;
    },
  };
}
