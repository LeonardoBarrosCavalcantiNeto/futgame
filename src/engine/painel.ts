import { SEGUNDOS_POR_TICK, type EventoPartida, type Placar } from "./tipos-partida";

/** Eventos dos ticks até `ultimoTick` (inclusive), na ordem em que aconteceram. */
export function eventosAteTick(
  eventos: readonly EventoPartida[],
  ultimoTick: number,
): EventoPartida[] {
  return eventos.filter((evento) => evento.tick <= ultimoTick);
}

/** Placar considerando só os gols dos ticks até `ultimoTick` (inclusive). */
export function placarAteTick(eventos: readonly EventoPartida[], ultimoTick: number): Placar {
  const placar: Placar = { casa: 0, fora: 0 };
  for (const evento of eventos) {
    if (evento.tipo !== "GOL" || evento.tick > ultimoTick) continue;
    if (evento.time === "CASA") {
      placar.casa += 1;
    } else {
      placar.fora += 1;
    }
  }
  return placar;
}

/** Segundos de jogo no tick, com a fração (0 a 1) já percorrida dele. */
export function segundosDeJogo(tick: number, fracaoDoTick: number): number {
  const fracao = Math.min(1, Math.max(0, fracaoDoTick));
  return (Math.max(0, tick) + fracao) * SEGUNDOS_POR_TICK;
}

/** Relógio da partida no formato mm:ss (45:00 no intervalo, 90:00 no fim). */
export function formatarRelogio(segundos: number): string {
  const total = Math.max(0, Math.floor(segundos));
  const minutos = Math.floor(total / 60);
  const resto = total % 60;
  return `${String(minutos).padStart(2, "0")}:${String(resto).padStart(2, "0")}`;
}
