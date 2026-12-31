import type { Banco } from "../banco";
import type { InstrucaoIndividual } from "../../engine/instrucoes";

/**
 * Instruções individuais por jogador (9.17): persistidas por carreira,
 * valem em qualquer partida em que o jogador esteja em campo.
 */
export function criarInstrucaoJogadorRepositorio(obterBanco: () => Promise<Banco>) {
  return {
    /** Mapa jogadorId → instrução dos jogadores vinculados ao clube. */
    async listarDoClube(clubeId: number, banco?: Banco): Promise<Map<number, InstrucaoIndividual>> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<{ jogador_id: number; instrucao: InstrucaoIndividual }[]>(
        `SELECT i.jogador_id, i.instrucao
         FROM instrucoes_jogador i
         JOIN contratos c ON c.jogador_id = i.jogador_id AND c.ativo = 1
         WHERE c.clube_id = $1`,
        [clubeId],
      );
      return new Map(linhas.map((linha) => [linha.jogador_id, linha.instrucao]));
    },

    async buscarDoJogador(jogadorId: number, banco?: Banco): Promise<InstrucaoIndividual | null> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<{ instrucao: InstrucaoIndividual }[]>(
        "SELECT instrucao FROM instrucoes_jogador WHERE jogador_id = $1",
        [jogadorId],
      );
      return linhas[0]?.instrucao ?? null;
    },

    /** Grava (ou apaga com null) a instrução do jogador. */
    async definir(
      jogadorId: number,
      instrucao: InstrucaoIndividual | null,
      banco?: Banco,
    ): Promise<void> {
      const db = banco ?? (await obterBanco());
      if (instrucao === null) {
        await db.execute("DELETE FROM instrucoes_jogador WHERE jogador_id = $1", [jogadorId]);
        return;
      }
      await db.execute(
        `INSERT INTO instrucoes_jogador (jogador_id, instrucao) VALUES ($1, $2)
         ON CONFLICT (jogador_id) DO UPDATE SET instrucao = $2`,
        [jogadorId, instrucao],
      );
    },
  };
}

export type InstrucaoJogadorRepositorio = ReturnType<typeof criarInstrucaoJogadorRepositorio>;
