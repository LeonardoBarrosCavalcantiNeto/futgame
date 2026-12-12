import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { simularPartida } from "./partida";

describe("goleiro expulso", () => {
  it("alguma seed expulsa o goleiro (falta saindo do gol)", () => {
    const casa = escalar(() => 70, 1, 1);
    const fora = escalar(() => 70, 2, 12);
    const goleiroCasa = casa.titulares[0]!;
    const goleiroFora = fora.titulares[0]!;

    let achou = false;
    for (let seed = 1; seed <= 300 && !achou; seed++) {
      const resultado = simularPartida(casa, fora, seed);
      achou = resultado.eventos.some(
        (evento) =>
          evento.tipo === "CARTAO_VERMELHO" &&
          (evento.jogadorId === goleiroCasa.id || evento.jogadorId === goleiroFora.id),
      );
    }
    expect(achou).toBe(true);
  });
});
