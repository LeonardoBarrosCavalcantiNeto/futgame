import { suspensosAposPartidas, type SuspensaoDoJogador } from "../core/disciplina";
import { lesionadosAtuais, type LesionadoAtual } from "../core/lesionados";
import type { PartidaRepositorio } from "./repositorios/partida-repositorio";

/**
 * Quem está suspenso agora na temporada (derivado dos cartões já gravados).
 * Partida do clube seguinte sem o jogador = um jogo cumprido.
 */
export async function suspensosDaTemporada(
  partidas: PartidaRepositorio,
  temporadaId: number,
): Promise<SuspensaoDoJogador[]> {
  const cartoes = await partidas.listarCartoesDaTemporada(temporadaId);
  return suspensosAposPartidas(cartoes);
}

/** Suspensos de um clube específico na temporada. */
export async function suspensosDoClube(
  partidas: PartidaRepositorio,
  temporadaId: number,
  clubeId: number,
): Promise<SuspensaoDoJogador[]> {
  const todos = await suspensosDaTemporada(partidas, temporadaId);
  return todos.filter((suspensao) => suspensao.clubeId === clubeId);
}

/** Lesionados de um clube agora (última lesão dentro da janela de recuperação). */
export async function lesionadosDoClube(
  partidas: PartidaRepositorio,
  temporadaId: number,
  clubeId: number,
  dataReferencia: string,
): Promise<LesionadoAtual[]> {
  const lesoes = await partidas.listarLesoesDaTemporada(temporadaId);
  return lesionadosAtuais(lesoes, dataReferencia).filter((l) => l.clubeId === clubeId);
}
