export const VELOCIDADES = [1, 2, 4, 8] as const;
export type Velocidade = (typeof VELOCIDADES)[number];

/** Maior intervalo real (ms) que conta de um quadro para o outro. */
export const SALTO_MAXIMO_MS = 100;

/** Novo tempo da partida (ms no 1x) depois de passar `deltaRealMs` de tempo real. */
export function avancarTempo(
  tempoMs: number,
  deltaRealMs: number,
  velocidade: number,
  pausado: boolean,
  duracaoMs: number,
): number {
  if (pausado) return tempoMs;
  const delta = Math.min(Math.max(deltaRealMs, 0), SALTO_MAXIMO_MS);
  return Math.min(duracaoMs, tempoMs + delta * velocidade);
}
