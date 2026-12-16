import { describe, expect, it } from "vitest";
import { Aleatorio } from "../aleatorio";
import {
  decidirConfrontoEliminatorio,
  montarFaseSeguinte,
  montarPrimeiraFase,
  nomeDaFase,
  ordemDeSemeadura,
  quantidadeDeRodadas,
} from "./eliminatorias";

const clubes = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe("chave eliminatória genérica", () => {
  it("semeadura padrão: 1×8, 4×5, 2×7, 3×6", () => {
    expect(ordemDeSemeadura(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
    const { fase, totalDeFases } = montarPrimeiraFase(clubes(8), "jogo-unico");
    expect(totalDeFases).toBe(3);
    expect(fase.nome).toBe("Quartas de final");
    expect(fase.confrontos.map((c) => [c.casaId, c.foraId])).toEqual([
      [1, 8],
      [4, 5],
      [2, 7],
      [3, 6],
    ]);
    expect(fase.confrontos.every((c) => !c.bye && c.jogos.length === 1)).toBe(true);
  });

  it("5 clubes: 3 byes para as melhores sementes e um confronto real", () => {
    const { fase, totalDeFases } = montarPrimeiraFase(clubes(5), "jogo-unico");
    expect(totalDeFases).toBe(3);
    const byes = fase.confrontos.filter((c) => c.bye).map((c) => c.casaId);
    expect(byes).toEqual([1, 2, 3]);
    const reais = fase.confrontos.filter((c) => !c.bye);
    expect(reais).toHaveLength(1);
    expect([reais[0]!.casaId, reais[0]!.foraId]).toEqual([4, 5]);
    expect(quantidadeDeRodadas(5)).toBe(3);
    expect(quantidadeDeRodadas(2)).toBe(1);
  });

  it("ida e volta inverte o mando no segundo jogo; final neutra é única", () => {
    const { fase } = montarPrimeiraFase(clubes(4), "ida-volta");
    expect(fase.confrontos[0]!.jogos).toEqual([
      { casaId: 1, foraId: 4 },
      { casaId: 4, foraId: 1 },
    ]);

    const chave = montarPrimeiraFase(clubes(2), "ida-volta", { campoNeutroNaFinal: true });
    expect(chave.fase.nome).toBe("Final");
    expect(chave.fase.confrontos[0]!.jogos).toHaveLength(1);
  });

  it("avança as fases pareando os vencedores em ordem e nomeia certo", () => {
    const { fase, totalDeFases } = montarPrimeiraFase(clubes(8), "jogo-unico");
    const vencedores = fase.confrontos.map((c) =>
      decidirConfrontoEliminatorio(
        c,
        [{ mandanteId: c.casaId, visitanteId: c.foraId!, golsMandante: 2, golsVisitante: 0 }],
        50,
        50,
        new Aleatorio(1),
      ),
    );
    expect(vencedores).toEqual([1, 4, 2, 3]);

    const semis = montarFaseSeguinte(vencedores, "jogo-unico", 0, totalDeFases);
    expect(semis?.nome).toBe("Semifinais");
    expect(semis?.confrontos.map((c) => [c.casaId, c.foraId])).toEqual([
      [1, 4],
      [2, 3],
    ]);

    const final = montarFaseSeguinte([1, 2], "ida-volta", 1, totalDeFases);
    expect(final?.nome).toBe("Final");
    expect(final?.confrontos[0]!.jogos).toHaveLength(2);
    expect(montarFaseSeguinte([1], "jogo-unico", 2, totalDeFases)).toBeNull();
    expect(nomeDaFase(0, 6)).toBe("Rodada de 64");
  });

  it("decide agregado e pênaltis reaproveitando o cálculo atual", () => {
    const { fase } = montarPrimeiraFase(clubes(4), "ida-volta");
    const confronto = fase.confrontos[0]!;
    const vencedor = decidirConfrontoEliminatorio(
      confronto,
      [
        { mandanteId: 1, visitanteId: 4, golsMandante: 0, golsVisitante: 2 },
        { mandanteId: 4, visitanteId: 1, golsMandante: 0, golsVisitante: 3 },
      ],
      50,
      50,
      new Aleatorio(9),
    );
    expect(vencedor).toBe(1); // agregado 3×2 para o clube 1
  });

  it("rejeita repetidos e menos de 2 participantes", () => {
    expect(() => montarPrimeiraFase([1, 1], "jogo-unico")).toThrow(/repetidos/);
    expect(() => montarPrimeiraFase([1], "jogo-unico")).toThrow(/ao menos 2/);
  });
});
