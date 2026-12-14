import { describe, expect, it } from "vitest";
import { Aleatorio } from "../aleatorio";
import { confrontosDaProximaFase, proximaFase, vencedorDoConfronto } from "./mata-mata";

describe("mata-mata da Copa", () => {
  it("jogo único: quem fez mais gols vence; empate vai aos pênaltis", () => {
    const aleatorio = new Aleatorio(42);
    expect(
      vencedorDoConfronto(
        [{ mandanteId: 1, visitanteId: 2, golsMandante: 2, golsVisitante: 0 }],
        70,
        70,
        aleatorio,
      ),
    ).toBe(1);
    expect(
      vencedorDoConfronto(
        [{ mandanteId: 1, visitanteId: 2, golsMandante: 1, golsVisitante: 1 }],
        70,
        70,
        new Aleatorio(7),
      ),
    ).toBeOneOf([1, 2]);
  });

  it("ida e volta: vale o agregado", () => {
    const vencedor = vencedorDoConfronto(
      [
        { mandanteId: 1, visitanteId: 2, golsMandante: 2, golsVisitante: 0 },
        { mandanteId: 2, visitanteId: 1, golsMandante: 1, golsVisitante: 0 },
      ],
      70,
      70,
      new Aleatorio(1),
    );
    expect(vencedor).toBe(1);
  });

  it("próxima fase encaminha os vencedores; final decide o campeão", () => {
    expect(proximaFase("primeira")).toBe("oitavas");
    expect(proximaFase("final")).toBe("campeao");

    const confrontos = confrontosDaProximaFase([1, 2, 3, 4, 5, 6, 7, 8], "quartas", 99);
    expect(confrontos).toHaveLength(4);
    expect(confrontos.every((c) => c.idaEVolta)).toBe(true);
    const todos = confrontos.flatMap((c) => [c.mandanteId, c.visitanteId]);
    expect(new Set(todos).size).toBe(8);
  });
});
