import { MS_POR_TICK, PASSO_FIM_DO_CHUTE, PASSOS_POR_TICK, type Cena } from "./cena";
import {
  SEGUNDOS_POR_TICK,
  type EventoPartida,
  type Placar,
  type TipoEvento,
} from "./tipos-partida";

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

/** Passo do tick em que cada evento passa a valer na tela (o gol só depois que a bola cruza a linha). */
const PASSO_DO_EVENTO: Record<TipoEvento, number> = {
  GOL: PASSO_FIM_DO_CHUTE,
  DEFESA_GOLEIRO: PASSO_FIM_DO_CHUTE,
  CHUTE_PARA_FORA: PASSO_FIM_DO_CHUTE,
  ESCANTEIO: PASSO_FIM_DO_CHUTE,
  FALTA: 30,
  CARTAO_AMARELO: 30,
  CARTAO_VERMELHO: 30,
  SUBSTITUICAO: 0,
  LESAO: 0,
};

/** Eventos já visíveis: os de ticks anteriores e, no tick atual, os que já passaram do seu passo. */
export function eventosVisiveis(
  eventos: readonly EventoPartida[],
  tick: number,
  passoNoTick: number,
): EventoPartida[] {
  return eventos.filter(
    (evento) =>
      evento.tick < tick || (evento.tick === tick && passoNoTick >= PASSO_DO_EVENTO[evento.tipo]),
  );
}

/** Placar formado só pelos gols da lista de eventos. */
export function placarDosEventos(eventos: readonly EventoPartida[]): Placar {
  const placar: Placar = { casa: 0, fora: 0 };
  for (const evento of eventos) {
    if (evento.tipo !== "GOL") continue;
    if (evento.time === "CASA") {
      placar.casa += 1;
    } else {
      placar.fora += 1;
    }
  }
  return placar;
}

export interface SituacaoDoPainel {
  tick: number;
  /** Segundos de jogo (0 a 5400). */
  segundos: number;
  placar: Placar;
  eventos: EventoPartida[];
  fim: boolean;
  /** A bola está parada neste tick (falta, gol, escanteio ou saída de bola)? */
  bolaParada: boolean;
}

function lanceEhBolaParada(lance: import("./tipos-partida").Lance | undefined): boolean {
  if (!lance) return false;
  if (lance.tipo === "FALTA") return true;
  if (lance.tipo === "PERDA" && lance.causa === "BOLA_FORA") return true;
  if (lance.tipo === "CHUTE" && (lance.resultado === "GOL" || lance.resultado === "ESCANTEIO")) {
    return true;
  }
  return false;
}

/** O que o painel mostra no instante `tempoMs` da reprodução (ms no 1x). */
export function situacaoDoPainel(
  cena: Pick<Cena, "tickEm" | "inicioDoTickMs" | "duracaoMs"> & {
    lanceEm?: (tick: number) => import("./tipos-partida").Lance | undefined;
  },
  eventos: readonly EventoPartida[],
  tempoMs: number,
): SituacaoDoPainel {
  const tick = cena.tickEm(tempoMs);
  const inicio = cena.inicioDoTickMs(tick);
  const duracaoDoTick = cena.inicioDoTickMs(tick + 1) - inicio;
  const decorrido = Math.min(Math.max(tempoMs - inicio, 0), duracaoDoTick);
  const fracao = duracaoDoTick > 0 ? decorrido / duracaoDoTick : 0;
  const passoNoTick = (decorrido * PASSOS_POR_TICK) / MS_POR_TICK;

  const visiveis = eventosVisiveis(eventos, tick, passoNoTick);
  return {
    tick,
    segundos: segundosDeJogo(tick, fracao),
    placar: placarDosEventos(visiveis),
    eventos: visiveis,
    fim: tempoMs >= cena.duracaoMs,
    bolaParada: lanceEhBolaParada(cena.lanceEm?.(tick)) || tempoMs >= cena.duracaoMs,
  };
}
