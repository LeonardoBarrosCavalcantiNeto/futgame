import { describe, expect, it } from "vitest";
import type { Partida } from "../../core/modelos/partida";
import { agruparResultados } from "./agrupar-resultados";

const nomes = new Map([
  [1, "Alpha"],
  [2, "Beta"],
  [3, "Gama"],
]);

function partida(parcial: Partial<Partida>): Partida {
  return {
    id: 1,
    temporadaId: 1,
    rodada: 1,
    data: "2027-04-04",
    mandanteId: 1,
    visitanteId: 2,
    golsMandante: 2,
    golsVisitante: 0,
    status: "FINALIZADA",
    seed: 42,
    ...parcial,
  };
}

describe("agruparResultados", () => {
  it("agrupa as finalizadas por rodada em ordem crescente, com os nomes", () => {
    const rodadas = agruparResultados(
      [
        partida({
          id: 3,
          rodada: 2,
          mandanteId: 3,
          visitanteId: 1,
          golsMandante: 1,
          golsVisitante: 1,
        }),
        partida({ id: 1, rodada: 1 }),
        partida({
          id: 2,
          rodada: 1,
          mandanteId: 2,
          visitanteId: 3,
          golsMandante: 0,
          golsVisitante: 3,
        }),
      ],
      nomes,
    );

    expect(rodadas.map((r) => r.rodada)).toEqual([1, 2]);
    expect(rodadas[0]?.jogos).toEqual([
      { partidaId: 1, mandante: "Alpha", visitante: "Beta", golsMandante: 2, golsVisitante: 0 },
      { partidaId: 2, mandante: "Beta", visitante: "Gama", golsMandante: 0, golsVisitante: 3 },
    ]);
    expect(rodadas[1]?.jogos).toHaveLength(1);
  });

  it("ignora partida agendada ou sem placar", () => {
    const rodadas = agruparResultados(
      [
        partida({ id: 1, status: "AGENDADA", golsMandante: null, golsVisitante: null }),
        partida({ id: 2, golsMandante: null }),
      ],
      nomes,
    );

    expect(rodadas).toEqual([]);
  });

  it("usa 'Clube <id>' quando o nome não está no mapa", () => {
    const rodadas = agruparResultados([partida({ mandanteId: 99 })], nomes);

    expect(rodadas[0]?.jogos[0]?.mandante).toBe("Clube 99");
  });
});
