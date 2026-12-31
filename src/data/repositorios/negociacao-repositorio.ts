import type { Banco } from "../banco";

/** Uma mensagem da thread de negociação de uma proposta (9.46). */
export interface Negociacao {
  autor: "CPU" | "TREINADOR";
  texto: string;
}

export function criarNegociacaoRepositorio(obterBanco: () => Promise<Banco>) {
  return {
    async registrar(
      propostaId: number,
      autor: Negociacao["autor"],
      texto: string,
      banco?: Banco,
    ): Promise<void> {
      const db = banco ?? (await obterBanco());
      await db.execute(
        "INSERT INTO negociacoes (proposta_id, autor, texto, criada_em) VALUES ($1, $2, $3, $4)",
        [propostaId, autor, texto, new Date().toISOString()],
      );
    },

    async listarDaProposta(propostaId: number, banco?: Banco): Promise<Negociacao[]> {
      const db = banco ?? (await obterBanco());
      return db.select<Negociacao[]>(
        `SELECT autor, texto FROM negociacoes
         WHERE proposta_id = $1 ORDER BY id`,
        [propostaId],
      );
    },
  };
}
