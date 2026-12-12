import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { criarCena, PASSOS_DO_CARRINHO } from "./cena";
import { simularPartida } from "./partida";
import { TICKS_POR_PARTIDA } from "./tipos-partida";

describe("cena do carrinho (desarme)", () => {
  it("o tick de desarme dura mais e a bola troca de dono sem erro", () => {
    const casa = escalar(() => 70, 1, 1);
    const fora = escalar(() => 70, 2, 12);

    let tickDesarme = -1;
    let resultado = simularPartida(casa, fora, 3);
    for (let seed = 3; seed < 40 && tickDesarme < 0; seed++) {
      resultado = simularPartida(casa, fora, seed);
      tickDesarme = resultado.ticks.findIndex(
        (registro) => registro.lance.tipo === "PERDA" && registro.lance.causa === "DESARME",
      );
    }
    expect(tickDesarme).toBeGreaterThanOrEqual(0);

    const cena = criarCena(resultado, { CASA: casa, FORA: fora }, 3);
    const duracao = cena.inicioDoTickMs(tickDesarme + 1) - cena.inicioDoTickMs(tickDesarme);
    // PASSOS_DO_CARRINHO passos a 1000/30 ms cada.
    expect(duracao).toBeGreaterThanOrEqual(PASSOS_DO_CARRINHO * (1000 / 30) - 1);
    expect(cena.quadroEm(cena.inicioDoTickMs(tickDesarme) + 10).jogadores.length).toBeGreaterThan(
      0,
    );
    expect(cena.duracaoMs).toBeGreaterThan(0);
    expect(TICKS_POR_PARTIDA).toBe(540);
  });
});
