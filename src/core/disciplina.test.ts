import { describe, expect, it } from "vitest";
import { estaSuspenso, suspensosAposPartidas, type PartidaCartoes } from "./disciplina";

function partida(
  partidaId: number,
  rodada: number,
  cartoes: PartidaCartoes["cartoes"],
  mandanteId = 1,
  visitanteId = 2,
): PartidaCartoes {
  return { partidaId, rodada, mandanteId, visitanteId, cartoes };
}

describe("suspensosAposPartidas", () => {
  it("3 amarelos suspendem por 1 jogo; ficar fora da próxima cumpre", () => {
    const partidas: PartidaCartoes[] = [
      partida(1, 1, [{ jogadorId: 10, clubeId: 1, amarelos: 1, vermelhos: 0 }]),
      partida(2, 2, [{ jogadorId: 10, clubeId: 1, amarelos: 1, vermelhos: 0 }]),
      partida(3, 3, [{ jogadorId: 10, clubeId: 1, amarelos: 1, vermelhos: 0 }]),
    ];

    expect(suspensosAposPartidas(partidas)).toMatchObject([{ jogadorId: 10, jogosRestantes: 1 }]);
    expect(estaSuspenso(partidas, 10)).toBe(true);

    const depois = [...partidas, partida(4, 4, [])];
    expect(suspensosAposPartidas(depois)).toEqual([]);
    expect(estaSuspenso(depois, 10)).toBe(false);
  });

  it("vermelho suspende por 2 jogos; cumpre um por partida fora", () => {
    const partidas: PartidaCartoes[] = [
      partida(1, 1, [{ jogadorId: 20, clubeId: 1, amarelos: 0, vermelhos: 1 }]),
      partida(2, 2, []),
    ];

    expect(suspensosAposPartidas(partidas)).toMatchObject([{ jogadorId: 20, jogosRestantes: 1 }]);

    const depois = [...partidas, partida(3, 3, [])];
    expect(suspensosAposPartidas(depois)).toEqual([]);
  });

  it("quem jogou limpo não cumpre; amarelo isolado não suspende", () => {
    const partidas: PartidaCartoes[] = [
      partida(1, 1, [{ jogadorId: 30, clubeId: 1, amarelos: 1, vermelhos: 0 }]),
      partida(2, 2, [{ jogadorId: 30, clubeId: 1, amarelos: 1, vermelhos: 0 }]),
    ];

    expect(suspensosAposPartidas(partidas)).toEqual([]);
  });
});
