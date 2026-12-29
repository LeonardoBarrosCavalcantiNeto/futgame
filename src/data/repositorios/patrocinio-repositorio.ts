import type { Banco } from "../banco";

export interface ContratoPatrocinio {
  clubeId: number;
  valorMensal: number;
  dataInicio: string;
  dataFim: string;
}

/** Contrato de patrocínio do clube (9.19): um patrocinador ativo por clube. */
export function criarPatrocinioRepositorio(obterBanco: () => Promise<Banco>) {
  return {
    async buscarDoClube(clubeId: number, banco?: Banco): Promise<ContratoPatrocinio | null> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<
        { clube_id: number; valor_mensal: number; data_inicio: string; data_fim: string }[]
      >(
        "SELECT clube_id, valor_mensal, data_inicio, data_fim FROM patrocinios WHERE clube_id = $1",
        [clubeId],
      );
      const linha = linhas[0];
      return linha
        ? {
            clubeId: linha.clube_id,
            valorMensal: linha.valor_mensal,
            dataInicio: linha.data_inicio,
            dataFim: linha.data_fim,
          }
        : null;
    },

    async definir(contrato: ContratoPatrocinio, banco?: Banco): Promise<void> {
      const db = banco ?? (await obterBanco());
      await db.execute(
        `INSERT INTO patrocinios (clube_id, valor_mensal, data_inicio, data_fim)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (clube_id) DO UPDATE SET valor_mensal = $2, data_inicio = $3, data_fim = $4`,
        [contrato.clubeId, contrato.valorMensal, contrato.dataInicio, contrato.dataFim],
      );
    },

    async listarTodos(banco?: Banco): Promise<ContratoPatrocinio[]> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<
        { clube_id: number; valor_mensal: number; data_inicio: string; data_fim: string }[]
      >("SELECT clube_id, valor_mensal, data_inicio, data_fim FROM patrocinios");
      return linhas.map((linha) => ({
        clubeId: linha.clube_id,
        valorMensal: linha.valor_mensal,
        dataInicio: linha.data_inicio,
        dataFim: linha.data_fim,
      }));
    },

    async contarSemContrato(clubeIds: readonly number[], banco?: Banco): Promise<number> {
      const db = banco ?? (await obterBanco());
      if (clubeIds.length === 0) return 0;
      const marcadores = clubeIds.map((_, i) => `$${i + 1}`).join(",");
      const linhas = await db.select<{ total: number }[]>(
        `SELECT COUNT(*) AS total FROM clubes
         WHERE id IN (${marcadores})
           AND id NOT IN (SELECT clube_id FROM patrocinios)`,
        [...clubeIds],
      );
      return linhas[0]?.total ?? 0;
    },
  };
}

export type PatrocinioRepositorio = ReturnType<typeof criarPatrocinioRepositorio>;
