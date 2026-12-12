import { describe, expect, it } from "vitest";
import { eventosParaGravar } from "./eventos-para-gravar";
import type { EventoPartida } from "./tipos-partida";

describe("eventosParaGravar com substituição", () => {
  it("inclui SUBSTITUICAO com o id de quem entrou e descarta o resto", () => {
    const eventos: EventoPartida[] = [
      {
        tick: 270,
        minuto: 45,
        time: "CASA",
        tipo: "SUBSTITUICAO",
        jogadorId: 15,
        jogadorSaiuId: 11,
      },
      { tick: 10, minuto: 1, time: "CASA", tipo: "GOL", jogadorId: 9 },
      { tick: 20, minuto: 3, time: "FORA", tipo: "FALTA", jogadorId: 7 },
    ];

    expect(eventosParaGravar(eventos, 1, 2)).toEqual([
      { minuto: 45, tipo: "SUBSTITUICAO", jogadorId: 15, clubeId: 1 },
      { minuto: 1, tipo: "GOL", jogadorId: 9, clubeId: 1 },
    ]);
  });
});
