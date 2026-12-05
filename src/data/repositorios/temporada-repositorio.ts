import type { StatusTemporada, Temporada } from "../../core/modelos/temporada";
import type { Banco } from "../banco";

interface LinhaTemporada {
  id: number;
  competicao_id: number;
  ano: number;
  status: StatusTemporada;
}

function paraTemporada(linha: LinhaTemporada): Temporada {
  return {
    id: linha.id,
    competicaoId: linha.competicao_id,
    ano: linha.ano,
    status: linha.status,
  };
}

export function criarTemporadaRepositorio(obterBanco: () => Promise<Banco>) {
  async function buscar(competicaoId: number, ano: number): Promise<Temporada | null> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaTemporada[]>(
      "SELECT * FROM temporadas WHERE competicao_id = $1 AND ano = $2",
      [competicaoId, ano],
    );
    return linhas[0] ? paraTemporada(linhas[0]) : null;
  }

  async function criar(competicaoId: number, ano: number): Promise<Temporada> {
    if (await buscar(competicaoId, ano)) {
      throw new Error(`A temporada ${ano} desta competição já existe.`);
    }
    const banco = await obterBanco();
    const resultado = await banco.execute(
      "INSERT INTO temporadas (competicao_id, ano) VALUES ($1, $2)",
      [competicaoId, ano],
    );
    if (resultado.lastInsertId === undefined) {
      throw new Error("O banco não devolveu o id da temporada criada.");
    }
    return { id: resultado.lastInsertId, competicaoId, ano, status: "NAO_INICIADA" };
  }

  async function atualizarStatus(id: number, status: StatusTemporada): Promise<void> {
    const banco = await obterBanco();
    await banco.execute("UPDATE temporadas SET status = $1 WHERE id = $2", [status, id]);
  }

  return { buscar, criar, atualizarStatus };
}

export type TemporadaRepositorio = ReturnType<typeof criarTemporadaRepositorio>;
