import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { eventosAteTick, formatarRelogio, placarAteTick, segundosDeJogo } from "./painel";
import { simularPartida } from "./partida";
import {
  tickParaMinuto,
  TICKS_POR_PARTIDA,
  type EventoPartida,
  type Lado,
  type TipoEvento,
} from "./tipos-partida";

function evento(tick: number, time: Lado, tipo: TipoEvento): EventoPartida {
  return { tick, minuto: tickParaMinuto(tick), time, tipo, jogadorId: 1 };
}

const eventos = [
  evento(10, "CASA", "GOL"),
  evento(20, "FORA", "FALTA"),
  evento(30, "FORA", "GOL"),
  evento(30, "CASA", "ESCANTEIO"),
  evento(50, "CASA", "GOL"),
];

describe("placarAteTick", () => {
  it("conta só os gols até o tick informado, por time", () => {
    expect(placarAteTick(eventos, 9)).toEqual({ casa: 0, fora: 0 });
    expect(placarAteTick(eventos, 10)).toEqual({ casa: 1, fora: 0 });
    expect(placarAteTick(eventos, 30)).toEqual({ casa: 1, fora: 1 });
    expect(placarAteTick(eventos, 539)).toEqual({ casa: 2, fora: 1 });
  });

  it("bate com o placar final de partidas simuladas", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const resultado = simularPartida(
        escalar(() => 70, 1, 0),
        escalar(() => 70, 2, 100),
        seed,
      );
      expect(placarAteTick(resultado.eventos, TICKS_POR_PARTIDA - 1)).toEqual(resultado.placar);
    }
  });
});

describe("eventosAteTick", () => {
  it("corta os eventos depois do tick e mantém a ordem", () => {
    expect(eventosAteTick(eventos, 29).map((e) => e.tick)).toEqual([10, 20]);
    expect(eventosAteTick(eventos, 30)).toHaveLength(4);
    expect(eventosAteTick(eventos, -1)).toEqual([]);
  });
});

describe("relógio", () => {
  it("avança 10 segundos de jogo por tick, com a fração percorrida", () => {
    expect(segundosDeJogo(0, 0)).toBe(0);
    expect(segundosDeJogo(3, 0.5)).toBe(35);
    expect(segundosDeJogo(3, 7)).toBe(40);
    expect(segundosDeJogo(3, -1)).toBe(30);
  });

  it("formata em mm:ss", () => {
    expect(formatarRelogio(0)).toBe("00:00");
    expect(formatarRelogio(65)).toBe("01:05");
    expect(formatarRelogio(2700)).toBe("45:00");
    expect(formatarRelogio(5399.9)).toBe("89:59");
    expect(formatarRelogio(-5)).toBe("00:00");
  });

  it("chega a 45:00 no intervalo e a 90:00 no fim", () => {
    expect(formatarRelogio(segundosDeJogo(TICKS_POR_PARTIDA / 2, 0))).toBe("45:00");
    expect(formatarRelogio(segundosDeJogo(TICKS_POR_PARTIDA, 0))).toBe("90:00");
  });
});
