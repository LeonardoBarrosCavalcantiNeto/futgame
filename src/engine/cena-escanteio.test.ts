import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { criarCena, PASSOS_POR_RESULTADO } from "./cena";
import { simularPartida } from "./partida";

describe("cena do escanteio (bola parada)", () => {
  it("o tick de escanteio dura mais (espera na bandeira) e não quebra", () => {
    const casa = escalar(() => 70, 1, 1);
    const fora = escalar(() => 70, 2, 12);

    let resultado = simularPartida(casa, fora, 1);
    let tickEscanteio = -1;
    for (let seed = 1; seed < 60 && tickEscanteio < 0; seed++) {
      resultado = simularPartida(casa, fora, seed);
      tickEscanteio = resultado.ticks.findIndex(
        (registro) => registro.lance.tipo === "CHUTE" && registro.lance.resultado === "ESCANTEIO",
      );
    }
    expect(tickEscanteio).toBeGreaterThanOrEqual(0);
    expect(PASSOS_POR_RESULTADO.ESCANTEIO).toBeGreaterThan(PASSOS_POR_RESULTADO.DEFESA);

    const cena = criarCena(resultado, { CASA: casa, FORA: fora }, 1);
    const duracao = cena.inicioDoTickMs(tickEscanteio + 1) - cena.inicioDoTickMs(tickEscanteio);
    expect(duracao).toBeGreaterThanOrEqual(PASSOS_POR_RESULTADO.ESCANTEIO * (1000 / 30) - 1);
    expect(cena.quadroEm(cena.inicioDoTickMs(tickEscanteio) + 10).jogadores.length).toBeGreaterThan(
      0,
    );

    // Durante a espera (bola na bandeira), vários jogadores estão na área do fundo atacado.
    const registro = resultado.ticks[tickEscanteio]!;
    const chutadorId = registro.lance.tipo === "CHUTE" ? registro.lance.chutadorId : -1;
    const fundoX = registro.posse === "CASA" ? 1 : 0;
    const meioDaEspera =
      cena.inicioDoTickMs(tickEscanteio) + (PASSOS_POR_RESULTADO.ESCANTEIO * 0.6 * 1000) / 30;
    const quadro = cena.quadroEm(meioDaEspera);
    const naArea = quadro.jogadores.filter((jogador) => {
      const pertoDoFundo = fundoX === 1 ? jogador.x > 0.75 : jogador.x < 0.25;
      return pertoDoFundo && jogador.id !== chutadorId;
    });
    expect(naArea.length).toBeGreaterThanOrEqual(6);
  });
});
