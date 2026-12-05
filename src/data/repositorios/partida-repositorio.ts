import type { NovaPartida, Partida, StatusPartida } from "../../core/modelos/partida";
import type { Banco } from "../banco";

/** Partidas por INSERT: 100 linhas x 5 parâmetros, bem abaixo do limite de variáveis do SQLite. */
const TAMANHO_DO_LOTE = 100;

interface LinhaPartida {
  id: number;
  temporada_id: number;
  rodada: number;
  data: string;
  mandante_id: number;
  visitante_id: number;
  gols_mandante: number | null;
  gols_visitante: number | null;
  status: StatusPartida;
  seed: number | null;
}

function paraPartida(linha: LinhaPartida): Partida {
  return {
    id: linha.id,
    temporadaId: linha.temporada_id,
    rodada: linha.rodada,
    data: linha.data,
    mandanteId: linha.mandante_id,
    visitanteId: linha.visitante_id,
    golsMandante: linha.gols_mandante,
    golsVisitante: linha.gols_visitante,
    status: linha.status,
    seed: linha.seed,
  };
}

export function criarPartidaRepositorio(obterBanco: () => Promise<Banco>) {
  /** Grava o calendário (partidas AGENDADAS) da temporada, em lotes. */
  async function inserirCalendario(
    temporadaId: number,
    partidas: readonly NovaPartida[],
  ): Promise<void> {
    const banco = await obterBanco();
    for (let inicio = 0; inicio < partidas.length; inicio += TAMANHO_DO_LOTE) {
      const lote = partidas.slice(inicio, inicio + TAMANHO_DO_LOTE);
      const parametros: unknown[] = [];
      const linhas = lote.map((partida, k) => {
        const base = k * 5;
        parametros.push(
          temporadaId,
          partida.rodada,
          partida.data,
          partida.mandanteId,
          partida.visitanteId,
        );
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5})`;
      });
      await banco.execute(
        `INSERT INTO partidas (temporada_id, rodada, data, mandante_id, visitante_id)
         VALUES ${linhas.join(", ")}`,
        parametros,
      );
    }
  }

  async function listarDaRodada(temporadaId: number, rodada: number): Promise<Partida[]> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaPartida[]>(
      "SELECT * FROM partidas WHERE temporada_id = $1 AND rodada = $2 ORDER BY id",
      [temporadaId, rodada],
    );
    return linhas.map(paraPartida);
  }

  async function listarDaTemporada(temporadaId: number): Promise<Partida[]> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaPartida[]>(
      "SELECT * FROM partidas WHERE temporada_id = $1 ORDER BY rodada, id",
      [temporadaId],
    );
    return linhas.map(paraPartida);
  }

  async function buscarPorId(id: number): Promise<Partida | null> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaPartida[]>("SELECT * FROM partidas WHERE id = $1", [id]);
    return linhas[0] ? paraPartida(linhas[0]) : null;
  }

  return { inserirCalendario, listarDaRodada, listarDaTemporada, buscarPorId };
}

export type PartidaRepositorio = ReturnType<typeof criarPartidaRepositorio>;
