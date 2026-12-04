import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { simularPartida } from "./partida";
import type { RegistroTick, ResultadoPartida } from "./tipos-partida";

const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);

function jogar(seed: number): ResultadoPartida {
  return simularPartida(
    escalar(() => 70, 1, 0),
    escalar(() => 70, 2, 100),
    seed,
  );
}

/** Todos os jogadores citados por um tick: quem está com a bola e os ids do lance. */
function idsDoRegistro(registro: RegistroTick): number[] {
  const ids = [registro.jogadorComBolaId];
  for (const [chave, valor] of Object.entries(registro.lance)) {
    if (chave.endsWith("Id") && typeof valor === "number") ids.push(valor);
  }
  return ids;
}

describe("expulsão na partida", () => {
  it("o expulso não participa de nenhum lance depois do cartão vermelho", () => {
    let expulsoes = 0;
    for (const seed of SEEDS) {
      const resultado = jogar(seed);
      for (const vermelho of resultado.eventos.filter((e) => e.tipo === "CARTAO_VERMELHO")) {
        expulsoes += 1;
        for (const registro of resultado.ticks.filter((t) => t.tick > vermelho.tick)) {
          expect(idsDoRegistro(registro)).not.toContain(vermelho.jogadorId);
        }
      }
    }
    expect(expulsoes).toBeGreaterThan(0);
  });

  it("nenhum evento depois do vermelho cita o expulso", () => {
    for (const seed of SEEDS) {
      const resultado = jogar(seed);
      for (const vermelho of resultado.eventos.filter((e) => e.tipo === "CARTAO_VERMELHO")) {
        const depois = resultado.eventos.filter(
          (e) => e.tick > vermelho.tick && e.jogadorId === vermelho.jogadorId,
        );
        expect(depois).toEqual([]);
      }
    }
  });
});
