import type { Banco } from "../banco";
import type { Estadio } from "../../core/modelos/estadio";

interface LinhaEstadio {
  id: string;
  nome: string;
  cidade: string | null;
  capacidade: number | null;
}

function paraEstadio(linha: LinhaEstadio): Estadio {
  return {
    id: linha.id,
    nome: linha.nome,
    cidade: linha.cidade,
    capacidade: linha.capacidade,
  };
}

/** Estádios do clube (Marco 8, 8.2A): tabela própria, id estável de pack. */
export function criarEstadioRepositorio(obterBanco: () => Promise<Banco>) {
  return {
    /** Insere (ou substitui — idempotente por id de pack) um estádio. */
    async inserir(estadio: Estadio, banco?: Banco): Promise<void> {
      const db = banco ?? (await obterBanco());
      await db.execute(
        `INSERT OR REPLACE INTO estadios (id, nome, cidade, capacidade) VALUES ($1, $2, $3, $4)`,
        [estadio.id, estadio.nome, estadio.cidade, estadio.capacidade],
      );
    },

    async buscarPorId(id: string, banco?: Banco): Promise<Estadio | null> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<LinhaEstadio[]>(
        "SELECT id, nome, cidade, capacidade FROM estadios WHERE id = $1",
        [id],
      );
      return linhas[0] ? paraEstadio(linhas[0]) : null;
    },

    /** Estádio do clube, via `clubes.estadio_id`; null se o clube não tem. */
    async buscarDoClube(clubeId: number, banco?: Banco): Promise<Estadio | null> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<LinhaEstadio[]>(
        `SELECT e.id, e.nome, e.cidade, e.capacidade
         FROM estadios e
         JOIN clubes c ON c.estadio_id = e.id
         WHERE c.id = $1`,
        [clubeId],
      );
      return linhas[0] ? paraEstadio(linhas[0]) : null;
    },

    async listar(banco?: Banco): Promise<Estadio[]> {
      const db = banco ?? (await obterBanco());
      const linhas = await db.select<LinhaEstadio[]>(
        "SELECT id, nome, cidade, capacidade FROM estadios ORDER BY nome",
      );
      return linhas.map(paraEstadio);
    },
  };
}
