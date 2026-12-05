import type { Competicao, TipoCompeticao } from "../../core/modelos/competicao";
import type { Banco } from "../banco";

interface LinhaCompeticao {
  id: number;
  nome: string;
  tipo: TipoCompeticao;
  nivel: number | null;
}

function paraCompeticao(linha: LinhaCompeticao): Competicao {
  return { id: linha.id, nome: linha.nome, tipo: linha.tipo, nivel: linha.nivel };
}

export function criarCompeticaoRepositorio(obterBanco: () => Promise<Banco>) {
  /** Ligas por nível (Série A antes da Série B); competições sem nível vão para o fim. */
  async function listar(): Promise<Competicao[]> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaCompeticao[]>(
      "SELECT * FROM competicoes ORDER BY nivel IS NULL, nivel, id",
    );
    return linhas.map(paraCompeticao);
  }

  async function buscarPorNome(nome: string): Promise<Competicao | null> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaCompeticao[]>(
      "SELECT * FROM competicoes WHERE nome = $1",
      [nome],
    );
    return linhas[0] ? paraCompeticao(linhas[0]) : null;
  }

  async function listarIdsDosClubes(competicaoId: number): Promise<number[]> {
    const banco = await obterBanco();
    const linhas = await banco.select<{ id: number }[]>(
      "SELECT id FROM clubes WHERE competicao_id = $1 ORDER BY id",
      [competicaoId],
    );
    return linhas.map((linha) => linha.id);
  }

  return { listar, buscarPorNome, listarIdsDosClubes };
}

export type CompeticaoRepositorio = ReturnType<typeof criarCompeticaoRepositorio>;
