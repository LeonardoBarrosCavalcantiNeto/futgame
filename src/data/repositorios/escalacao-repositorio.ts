import type { EscalacaoSalva, FormacaoSalva } from "../../core/modelos/escalacao-salva";

export type { EscalacaoSalva } from "../../core/modelos/escalacao-salva";
import type { Banco } from "../banco";
import { getDb } from "../db";

interface LinhaEscalacao {
  formacao: FormacaoSalva;
  titulares: string;
  reservas: string;
}

const FORMACOES: readonly FormacaoSalva[] = ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2"];

function paraIds(texto: string): number[] {
  if (!texto || texto.trim() === "") return [];
  const valores = texto.split(",").map((parte) => Number(parte.trim()));
  if (valores.some((valor) => !Number.isInteger(valor) || valor <= 0)) {
    throw new Error(`Escalação salva com ids inválidos: "${texto}".`);
  }
  return valores;
}

/** Repositório da escalação salva (uma por clube). */
export function criarEscalacaoRepositorio(obterBanco: () => Promise<Banco>) {
  async function buscar(clubeId: number): Promise<EscalacaoSalva | null> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaEscalacao[]>(
      "SELECT formacao, titulares, reservas FROM escalacoes WHERE clube_id = $1",
      [clubeId],
    );
    const linha = linhas[0];
    if (!linha) return null;
    if (!FORMACOES.includes(linha.formacao)) {
      throw new Error(`Formação salva desconhecida: "${linha.formacao}".`);
    }
    return {
      clubeId,
      formacao: linha.formacao,
      titulares: paraIds(linha.titulares),
      reservas: paraIds(linha.reservas),
    };
  }

  async function salvar(clubeId: number, salva: EscalacaoSalva): Promise<void> {
    if (!FORMACOES.includes(salva.formacao as FormacaoSalva)) {
      throw new Error(`Formação desconhecida: "${salva.formacao}".`);
    }
    if (salva.titulares.length !== 11) {
      throw new Error(`A escalação precisa de 11 titulares, recebeu ${salva.titulares.length}.`);
    }
    const todos = [...salva.titulares, ...salva.reservas];
    if (new Set(todos).size !== todos.length) {
      throw new Error("Jogador repetido na escalação.");
    }
    const banco = await obterBanco();
    await banco.execute(
      `INSERT INTO escalacoes (clube_id, formacao, titulares, reservas)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT(clube_id) DO UPDATE SET
         formacao = excluded.formacao,
         titulares = excluded.titulares,
         reservas = excluded.reservas`,
      [clubeId, salva.formacao, salva.titulares.join(","), salva.reservas.join(",")],
    );
  }

  return { buscar, salvar };
}

export type EscalacaoRepositorio = ReturnType<typeof criarEscalacaoRepositorio>;

/** Escalação salva do slot ativo (a do clube do treinador). */
export const escalacaoSalvaDoJogo = criarEscalacaoRepositorio(getDb);
