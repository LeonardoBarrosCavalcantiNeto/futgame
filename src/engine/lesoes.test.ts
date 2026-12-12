import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { simularPartida } from "./partida";

describe("lesões na partida", () => {
  it("alguma seed produz lesão e o lesionado não volta a aparecer", () => {
    const casa = escalar(() => 70, 1, 1);
    const fora = escalar(() => 70, 2, 12);

    let achou = false;
    let lesionadoId = -1;
    for (let seed = 1; seed <= 2000 && !achou; seed++) {
      const resultado = simularPartida(casa, fora, seed);
      const evento = resultado.eventos.find((e) => e.tipo === "LESAO");
      if (evento) {
        achou = true;
        lesionadoId = evento.jogadorId ?? -1;
        // Depois da lesão, o jogador não conduz a bola nem falta.
        const depois = resultado.ticks.slice(evento.tick + 1);
        expect(depois.every((t) => t.jogadorComBolaId !== lesionadoId)).toBe(true);
        expect(
          resultado.eventos
            .filter((e) => e.tick > evento.tick)
            .every((e) => e.jogadorId !== lesionadoId),
        ).toBe(true);
      }
    }
    expect(achou).toBe(true);
    expect(lesionadoId).toBeGreaterThan(0);
  });
});
