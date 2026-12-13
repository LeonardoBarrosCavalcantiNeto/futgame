/**
 * Fadiga do jogador (0 = descansado, 100 = exausto), derivada da minutagem
 * nas partidas recentes: quem joga os 90' seguidos acumula fadiga; quem fica
 * de fora recupera. Aplicada como fator de rendimento na força do time —
 * é a rotação forçada: repetir o mesmo 11 cobra preço.
 */

/** Faixa da fadiga (0–100). */
export const FADIGA_MINIMA = 0;
export const FADIGA_MAXIMA = 100;

export interface MinutagemPorPartida {
  /** Rodada da partida na temporada. */
  rodada: number;
  /** Minutos aproximados jogados nesta partida (0 = ficou fora). */
  minutos: number;
}

/** Quantas rodadas recentes contam para a fadiga. */
export const RODADAS_DA_FADIGA = 4;

/**
 * Fadiga a partir da minutagem por partida (qualquer ordem): cada partida
 * recente soma minutos/90 × peso, e partidas longe pesam menos.
 * Titular em tudo: ~85–100. Descansado: perto de 0.
 */
export function calcularFadiga(partidas: readonly MinutagemPorPartida[]): number {
  if (partidas.length === 0) return 0;
  const ordenadas = [...partidas].sort((a, b) => b.rodada - a.rodada);
  let fadiga = 0;
  ordenadas.slice(0, RODADAS_DA_FADIGA).forEach((partida, indice) => {
    const peso = 1 - indice * 0.15;
    fadiga += (Math.min(90, Math.max(0, partida.minutos)) / 90) * 30 * peso;
  });
  return Math.min(FADIGA_MAXIMA, Math.max(FADIGA_MINIMA, Math.round(fadiga)));
}

/**
 * Fator de rendimento da fadiga: descansado = 1; exausto = 0,88.
 * Junta com o fator da moral multiplicando (ver forca-time).
 */
export function fatorDaFadiga(fadiga: number): number {
  const limitada = Math.min(FADIGA_MAXIMA, Math.max(FADIGA_MINIMA, fadiga));
  return 1 - (limitada / FADIGA_MAXIMA) * 0.12;
}
