import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { criarCena, MS_POR_TICK, PASSO_FIM_DO_CHUTE, PASSOS_POR_TICK } from "./cena";
import { formatarRelogio, situacaoDoPainel } from "./painel";
import { simularPartida } from "./partida";
import type { Placar } from "./tipos-partida";

const casa = escalar(() => 72, 1, 0);
const fora = escalar(() => 70, 2, 100);
const resultado = simularPartida(casa, fora, 11);
const cena = criarCena(resultado, { CASA: casa, FORA: fora });

const MS_POR_PASSO = MS_POR_TICK / PASSOS_POR_TICK;
const total = (placar: Placar): number => placar.casa + placar.fora;

describe("situacaoDoPainel", () => {
  it("começa em 00:00, sem placar nem eventos", () => {
    const situacao = situacaoDoPainel(cena, resultado.eventos, 0);
    expect(formatarRelogio(situacao.segundos)).toBe("00:00");
    expect(situacao.placar).toEqual({ casa: 0, fora: 0 });
    expect(situacao.eventos).toEqual([]);
    expect(situacao.fim).toBe(false);
  });

  it("termina em 90:00 com o placar e os eventos da partida", () => {
    const situacao = situacaoDoPainel(cena, resultado.eventos, cena.duracaoMs);
    expect(formatarRelogio(situacao.segundos)).toBe("90:00");
    expect(situacao.placar).toEqual(resultado.placar);
    expect(situacao.eventos).toHaveLength(resultado.eventos.length);
    expect(situacao.fim).toBe(true);
  });

  it("só conta o gol depois que a bola cruza a linha", () => {
    const gol = resultado.eventos.find((evento) => evento.tipo === "GOL");
    expect(gol).toBeDefined();
    if (!gol) return;

    const antesDoTick = resultado.eventos.filter(
      (evento) => evento.tipo === "GOL" && evento.tick < gol.tick,
    ).length;
    const inicio = cena.inicioDoTickMs(gol.tick);

    const antes = situacaoDoPainel(
      cena,
      resultado.eventos,
      inicio + (PASSO_FIM_DO_CHUTE - 1) * MS_POR_PASSO,
    );
    const depois = situacaoDoPainel(
      cena,
      resultado.eventos,
      inicio + (PASSO_FIM_DO_CHUTE + 1) * MS_POR_PASSO,
    );

    expect(total(antes.placar)).toBe(antesDoTick);
    expect(total(depois.placar)).toBe(antesDoTick + 1);
  });

  it("nunca desfaz placar, eventos nem relógio ao longo do tempo", () => {
    let placarAnterior = 0;
    let eventosAnteriores = 0;
    let segundosAnteriores = 0;

    for (let tempo = 0; tempo <= cena.duracaoMs; tempo += 500) {
      const situacao = situacaoDoPainel(cena, resultado.eventos, tempo);
      expect(total(situacao.placar)).toBeGreaterThanOrEqual(placarAnterior);
      expect(situacao.eventos.length).toBeGreaterThanOrEqual(eventosAnteriores);
      expect(situacao.segundos).toBeGreaterThanOrEqual(segundosAnteriores);
      placarAnterior = total(situacao.placar);
      eventosAnteriores = situacao.eventos.length;
      segundosAnteriores = situacao.segundos;
    }
  });
});
