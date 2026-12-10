import type { NovaPartida, Partida, StatusPartida } from "../../core/modelos/partida";
import type { ResultadoJogo } from "../../core/competicoes/classificacao";
import type { EventoGravado, ResultadoParaGravar } from "../../core/modelos/resultado-partida";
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

interface LinhaEvento {
  minuto: number;
  tipo: EventoGravado["tipo"];
  jogador_id: number | null;
  clube_id: number;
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

  /**
   * Grava o resultado: primeiro os eventos e, por último, o status FINALIZADA, que "confirma" a gravação.
   * Se algo falhar no meio, a partida continua AGENDADA e dá para tentar de novo sem duplicar eventos.
   */
  async function registrarResultado(
    partidaId: number,
    resultado: ResultadoParaGravar,
  ): Promise<void> {
    const partida = await buscarPorId(partidaId);
    if (!partida) throw new Error(`A partida ${partidaId} não existe.`);
    if (partida.status === "FINALIZADA") {
      throw new Error(`A partida ${partidaId} já tem resultado.`);
    }

    const banco = await obterBanco();
    await banco.execute("DELETE FROM eventos_partida WHERE partida_id = $1", [partidaId]);

    for (let inicio = 0; inicio < resultado.eventos.length; inicio += TAMANHO_DO_LOTE) {
      const lote = resultado.eventos.slice(inicio, inicio + TAMANHO_DO_LOTE);
      const parametros: unknown[] = [];
      const linhas = lote.map((evento, k) => {
        const base = k * 5;
        parametros.push(partidaId, evento.minuto, evento.tipo, evento.jogadorId, evento.clubeId);
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5})`;
      });
      await banco.execute(
        `INSERT INTO eventos_partida (partida_id, minuto, tipo, jogador_id, clube_id)
         VALUES ${linhas.join(", ")}`,
        parametros,
      );
    }

    await banco.execute(
      `UPDATE partidas
       SET gols_mandante = $1, gols_visitante = $2, seed = $3, status = 'FINALIZADA'
       WHERE id = $4`,
      [resultado.golsMandante, resultado.golsVisitante, resultado.seed, partidaId],
    );
  }

  /** Resultados das partidas já finalizadas, no formato que a classificação espera. */
  async function listarResultados(temporadaId: number): Promise<ResultadoJogo[]> {
    const banco = await obterBanco();
    const linhas = await banco.select<
      {
        mandante_id: number;
        visitante_id: number;
        gols_mandante: number;
        gols_visitante: number;
      }[]
    >(
      `SELECT mandante_id, visitante_id, gols_mandante, gols_visitante FROM partidas
       WHERE temporada_id = $1 AND status = 'FINALIZADA' ORDER BY rodada, id`,
      [temporadaId],
    );
    return linhas.map((linha) => ({
      casa: linha.mandante_id,
      fora: linha.visitante_id,
      golsCasa: linha.gols_mandante,
      golsFora: linha.gols_visitante,
    }));
  }

  /** Menor rodada que ainda tem partida agendada, ou null se a temporada acabou. */
  async function proximaRodadaPendente(temporadaId: number): Promise<number | null> {
    const banco = await obterBanco();
    const linhas = await banco.select<{ rodada: number | null }[]>(
      `SELECT MIN(rodada) AS rodada FROM partidas
       WHERE temporada_id = $1 AND status = 'AGENDADA'`,
      [temporadaId],
    );
    return linhas[0]?.rodada ?? null;
  }

  async function listarEventos(partidaId: number): Promise<EventoGravado[]> {
    const banco = await obterBanco();
    const linhas = await banco.select<LinhaEvento[]>(
      `SELECT minuto, tipo, jogador_id, clube_id FROM eventos_partida
       WHERE partida_id = $1 ORDER BY minuto, id`,
      [partidaId],
    );
    return linhas.map((linha) => ({
      minuto: linha.minuto,
      tipo: linha.tipo,
      jogadorId: linha.jogador_id,
      clubeId: linha.clube_id,
    }));
  }

  interface ContagemEvento {
    jogador_id: number;
    clube_id: number;
    quantidade: number;
  }

  /** Contagem de um tipo de evento por jogador (e clube) nas partidas da temporada. */
  async function contarEventosPorJogador(
    temporadaId: number,
    tipo: EventoGravado["tipo"],
  ): Promise<{ jogadorId: number; clubeId: number; quantidade: number }[]> {
    const banco = await obterBanco();
    const linhas = await banco.select<ContagemEvento[]>(
      `SELECT e.jogador_id, e.clube_id, COUNT(*) AS quantidade
       FROM eventos_partida e
       JOIN partidas p ON p.id = e.partida_id
       WHERE p.temporada_id = $1 AND e.tipo = $2 AND e.jogador_id IS NOT NULL
       GROUP BY e.jogador_id, e.clube_id`,
      [temporadaId, tipo],
    );
    return linhas.map((linha) => ({
      jogadorId: linha.jogador_id,
      clubeId: linha.clube_id,
      quantidade: linha.quantidade,
    }));
  }

  return {
    inserirCalendario,
    listarDaRodada,
    listarDaTemporada,
    buscarPorId,
    registrarResultado,
    listarEventos,
    listarResultados,
    proximaRodadaPendente,
    contarEventosPorJogador,
  };
}

export type PartidaRepositorio = ReturnType<typeof criarPartidaRepositorio>;
