/** Seed de cada partida da liga: a mesma na simulação rápida e na partida vista em 2D. */
export function sementeDaPartida(partidaId: number): number {
  return Math.imul(partidaId, 2654435761) >>> 0;
}
