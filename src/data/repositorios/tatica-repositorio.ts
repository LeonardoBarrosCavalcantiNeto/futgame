import type { Linhas, Mentalidade, Tatica } from "../../engine/tatica";
import { TATICA_PADRAO } from "../../engine/tatica";
import type { Banco } from "../banco";
import { getDb } from "../db";

interface LinhaTatica {
  mentalidade: Mentalidade;
  linhas: Linhas;
}

const MENTALIDADES: readonly Mentalidade[] = ["defensiva", "equilibrada", "ofensiva"];
const LINHAS: readonly Linhas[] = ["recuadas", "normais", "adiantadas"];

/** Repositório da tática salva (uma por clube). */
export function criarTaticaRepositorio(obterBanco: () => Promise<Banco>) {
  async function buscar(clubeId: number): Promise<Tatica> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaTatica[]>(
      "SELECT mentalidade, linhas FROM taticas WHERE clube_id = $1",
      [clubeId],
    );
    const linha = linhas[0];
    if (!linha) return { ...TATICA_PADRAO };
    if (!MENTALIDADES.includes(linha.mentalidade) || !LINHAS.includes(linha.linhas)) {
      throw new Error(
        `Tática salva inválida: mentalidade="${linha.mentalidade}", linhas="${linha.linhas}".`,
      );
    }
    return { mentalidade: linha.mentalidade, linhas: linha.linhas };
  }

  async function salvar(clubeId: number, tatica: Tatica): Promise<void> {
    if (!MENTALIDADES.includes(tatica.mentalidade) || !LINHAS.includes(tatica.linhas)) {
      throw new Error(`Tática inválida: ${tatica.mentalidade}/${tatica.linhas}.`);
    }
    const banco = await obterBanco();
    await banco.execute(
      `INSERT INTO taticas (clube_id, mentalidade, linhas)
       VALUES ($1, $2, $3)
       ON CONFLICT(clube_id) DO UPDATE SET
         mentalidade = excluded.mentalidade,
         linhas = excluded.linhas`,
      [clubeId, tatica.mentalidade, tatica.linhas],
    );
  }

  return { buscar, salvar };
}

export type TaticaRepositorio = ReturnType<typeof criarTaticaRepositorio>;

/** Tática salva do slot ativo (a do clube do treinador). */
export const taticaSalvaDoJogo = criarTaticaRepositorio(getDb);
