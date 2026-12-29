import type { Banco } from "../banco";

/** Base do clube (9.18): piscina de jovens sem contrato, vínculo nesta tabela. */
export function criarBaseRepositorio(obterBanco: () => Promise<Banco>) {
  return {
    async listarIdsDoClube(clubeId: number, banco?: Banco): Promise<number[]> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<{ jogador_id: number }[]>(
        "SELECT jogador_id FROM base WHERE clube_id = $1 ORDER BY jogador_id",
        [clubeId],
      );
      return linhas.map((linha) => linha.jogador_id);
    },

    async inserir(jogadorId: number, clubeId: number, banco?: Banco): Promise<void> {
      const db = banco ?? (await obterBanco());
      await db.execute("INSERT INTO base (jogador_id, clube_id) VALUES ($1, $2)", [
        jogadorId,
        clubeId,
      ]);
    },

    async remover(jogadorId: number, banco?: Banco): Promise<void> {
      const db = banco ?? (await obterBanco());
      await db.execute("DELETE FROM base WHERE jogador_id = $1", [jogadorId]);
    },

    async pertenceAoClube(jogadorId: number, clubeId: number, banco?: Banco): Promise<boolean> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<{ jogador_id: number }[]>(
        "SELECT jogador_id FROM base WHERE jogador_id = $1 AND clube_id = $2",
        [jogadorId, clubeId],
      );
      return linhas.length > 0;
    },

    /** Guarda de idempotência da virada: jovens nascidos na faixa de idade do ano. */
    async contarNascidosEntre(
      clubeId: number,
      nascimentoDe: string,
      nascimentoAte: string,
      banco?: Banco,
    ): Promise<number> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<{ total: number }[]>(
        `SELECT COUNT(*) AS total FROM base b
         JOIN jogadores j ON j.id = b.jogador_id
         WHERE b.clube_id = $1 AND j.data_nascimento BETWEEN $2 AND $3`,
        [clubeId, nascimentoDe, nascimentoAte],
      );
      return linhas[0]?.total ?? 0;
    },
  };
}

export type BaseRepositorio = ReturnType<typeof criarBaseRepositorio>;
