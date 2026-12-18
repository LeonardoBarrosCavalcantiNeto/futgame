import { describe, expect, it } from "vitest";
import { Aleatorio } from "../aleatorio";
import {
  montarChaveDePlayoffs,
  montarPlayIn,
  montarPlayoffDeVagas,
  parearSementes,
  vencedoresDosConfrontos,
} from "./playoffs";

const clubes = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe("play-in e playoffs", () => {
  it("pareia sementes melhor×pior em cruzamento olímpico", () => {
    expect(parearSementes([3, 4, 5, 6])).toEqual([
      [3, 6],
      [4, 5],
    ]);
  });

  it("Liga MX: 6 diretos + play-in 7º–10º, vencedores viram sementes 7–8 da chave", () => {
    const classificacao = clubes(10);
    const playIn = montarPlayIn(classificacao, 6, 4);
    expect(playIn.map((c) => [c.casaId, c.foraId])).toEqual([
      [7, 10],
      [8, 9],
    ]);
    expect(playIn.every((c) => c.jogos.length === 1)).toBe(true);

    const vencedores = vencedoresDosConfrontos(
      playIn,
      new Map([
        ["playin-c0", [{ mandanteId: 7, visitanteId: 10, golsMandante: 2, golsVisitante: 1 }]],
        ["playin-c1", [{ mandanteId: 8, visitanteId: 9, golsMandante: 0, golsVisitante: 1 }]],
      ]),
      new Map(),
      new Aleatorio(1),
    );
    expect(vencedores).toEqual([7, 9]);

    const { fase, totalDeFases } = montarChaveDePlayoffs(
      classificacao,
      6,
      vencedores,
      "jogo-unico",
    );
    expect(totalDeFases).toBe(3);
    // Sementes da chave: 1,2,3,4,5,6,7,9 → pareamento semeado padrão.
    expect(fase.confrontos.map((c) => [c.casaId, c.foraId])).toEqual([
      [1, 9],
      [4, 5],
      [2, 7],
      [3, 6],
    ]);
  });

  it("playoff de vagas da Série B: 3º–6º em ida e volta por 2 acessos", () => {
    const confrontos = montarPlayoffDeVagas([3, 4, 5, 6], 2, "ida-volta");
    expect(confrontos.map((c) => [c.casaId, c.foraId])).toEqual([
      [3, 6],
      [4, 5],
    ]);
    expect(confrontos[0]!.jogos).toEqual([
      { casaId: 3, foraId: 6 },
      { casaId: 6, foraId: 3 },
    ]);

    const promovidos = vencedoresDosConfrontos(
      confrontos,
      new Map([
        [
          "vagas-c0",
          [
            { mandanteId: 3, visitanteId: 6, golsMandante: 1, golsVisitante: 0 },
            { mandanteId: 6, visitanteId: 3, golsMandante: 1, golsVisitante: 1 },
          ],
        ],
        [
          "vagas-c1",
          [
            { mandanteId: 4, visitanteId: 5, golsMandante: 0, golsVisitante: 1 },
            { mandanteId: 5, visitanteId: 4, golsMandante: 0, golsVisitante: 2 },
          ],
        ],
      ]),
      new Map(),
      new Aleatorio(3),
    );
    expect(promovidos).toEqual([3, 4]);
  });

  it("valida quantidades incoerentes", () => {
    expect(() => montarPlayIn(clubes(10), 6, 1)).toThrow(/par/);
    expect(() => montarPlayIn(clubes(10), 6, 3)).toThrow(/par/);
    expect(() => montarPlayIn(clubes(10), 8, 4)).toThrow(/ultrapassam/);
    expect(() => montarPlayoffDeVagas([1, 2, 3], 2, "jogo-unico")).toThrow(/dobro das vagas/);
    expect(() => montarChaveDePlayoffs([1], 1, [], "jogo-unico")).toThrow(/ao menos 2/);
  });
});
