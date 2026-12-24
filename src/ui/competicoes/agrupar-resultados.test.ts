import { describe, expect, it } from "vitest";
import type { Partida } from "../../core/modelos/partida";
import { gerarRodadasDeGrupos, sortearGrupos } from "../../core/competicoes/grupos";
import {
  agruparResultados,
  montarChaveDaCopa,
  montarGruposParaMostrar,
  montarPlayoffsParaMostrar,
  secaoDaCompeticao,
} from "./agrupar-resultados";

const nomes = new Map([
  [1, "Alpha"],
  [2, "Beta"],
  [3, "Gama"],
  [4, "Delta"],
  [5, "Épsilon"],
  [6, "Zeta"],
  [7, "Eta"],
  [8, "Teta"],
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

describe("seções multi-formato (task 7.8)", () => {
  it("decide a seção pelo formato da competição", () => {
    expect(secaoDaCompeticao("LIGA", "liga-turno-returno")).toBe("tabela");
    expect(secaoDaCompeticao("LIGA", "liga-turno-unico")).toBe("tabela");
    expect(secaoDaCompeticao("LIGA", "liga-turno-unico-grupos")).toBe("grupos");
    expect(secaoDaCompeticao("LIGA", "hibrido-liga-playoffs")).toBe("playoffs");
    expect(secaoDaCompeticao("COPA", "copa-grupos-mata-mata")).toBe("grupos");
    expect(secaoDaCompeticao("COPA", "copa-suico")).toBe("suico");
    expect(secaoDaCompeticao("COPA", "copa-fase-de-liga")).toBe("suico");
    expect(secaoDaCompeticao("COPA", "copa-entrada-escalonada")).toBe("chave");
    expect(secaoDaCompeticao("LIGA", null)).toBe("tabela");
  });

  it("monta grupos com tabela parcial a partir das partidas jogadas", () => {
    const grupos = sortearGrupos([1, 2, 3, 4, 5, 6, 7, 8], 2, 7);
    const rodadas = gerarRodadasDeGrupos(grupos, 1);
    const partidas: Partida[] = rodadas.flatMap((rodada, indice) =>
      rodada.map((confronto, ordem) => ({
        id: indice * 4 + ordem + 1,
        temporadaId: 1,
        rodada: indice + 1,
        data: "2027-04-04",
        mandanteId: confronto.casa,
        visitanteId: confronto.fora,
        golsMandante: 2,
        golsVisitante: 0,
        status: "FINALIZADA" as const,
        seed: 1,
      })),
    );
    const paraMostrar = montarGruposParaMostrar(
      partidas,
      grupos.map((clubes, i) => ({ nome: `Grupo ${String.fromCharCode(65 + i)}`, clubes })),
      nomes,
    );
    expect(paraMostrar).toHaveLength(2);
    expect(paraMostrar[0]?.clubes).toHaveLength(4);
    expect(paraMostrar[0]?.jogos).toBeGreaterThan(0);
    expect(paraMostrar[0]?.classificacao[0]?.pontos).toBeGreaterThan(0);
  });

  it("monta a chave de playoffs a partir das partidas por rodada", () => {
    const partidas: Partida[] = [
      partida({ id: 1, rodada: 1, mandanteId: 1, visitanteId: 8 }),
      partida({ id: 2, rodada: 1, mandanteId: 4, visitanteId: 5 }),
      partida({ id: 3, rodada: 2, mandanteId: 1, visitanteId: 4, data: "2027-04-11" }),
    ];
    const fases = montarPlayoffsParaMostrar(partidas, nomes);
    expect(fases.map((f) => f.nome)).toEqual(["Semifinais", "Final"]);
    expect(fases[0]?.confrontos).toHaveLength(2);
    expect(fases[1]?.confrontos[0]?.mandante).toBe("Alpha");
  });

  it("com ida e volta, agrupa as duas pernas numa fase só, com agregado (8.4-5)", () => {
    const partidas: Partida[] = [
      // Semifinal ida (rodada 1), volta (2, mando invertido).
      partida({
        id: 1,
        rodada: 1,
        mandanteId: 1,
        visitanteId: 4,
        golsMandante: 2,
        golsVisitante: 0,
      }),
      partida({
        id: 2,
        rodada: 1,
        mandanteId: 2,
        visitanteId: 3,
        golsMandante: 1,
        golsVisitante: 1,
      }),
      partida({
        id: 3,
        rodada: 2,
        mandanteId: 4,
        visitanteId: 1,
        golsMandante: 1,
        golsVisitante: 0,
        data: "2027-04-11",
      }),
      partida({
        id: 4,
        rodada: 2,
        mandanteId: 3,
        visitanteId: 2,
        golsMandante: 0,
        golsVisitante: 0,
        data: "2027-04-11",
      }),
      // Final ida (3) e volta (4).
      partida({
        id: 5,
        rodada: 3,
        mandanteId: 1,
        visitanteId: 2,
        golsMandante: 1,
        golsVisitante: 0,
        data: "2027-04-18",
      }),
      partida({
        id: 6,
        rodada: 4,
        mandanteId: 2,
        visitanteId: 1,
        golsMandante: 0,
        golsVisitante: 2,
        data: "2027-04-25",
      }),
    ];
    const fases = montarPlayoffsParaMostrar(partidas, nomes, 2);
    expect(fases.map((f) => f.nome)).toEqual(["Semifinais", "Final"]);
    const semis = fases[0]!.confrontos;
    expect(semis).toHaveLength(2);
    expect(semis[0]).toMatchObject({ mandante: "Alpha", visitante: "Delta", agregado: "2 x 1" });
    expect(semis[0]!.jogos).toHaveLength(2);
    expect(semis[0]!.jogos[1]).toMatchObject({
      mandante: "Delta",
      visitante: "Alpha",
      placar: "1 x 0",
    });
    expect(semis[1]).toMatchObject({ mandante: "Beta", visitante: "Gama", agregado: "1 x 1" });
    expect(fases[1]!.confrontos[0]).toMatchObject({ agregado: "3 x 0" });
    expect(fases[1]!.confrontos[0]!.jogos).toHaveLength(2);
  });

  it("com play-in, a rodada extra é a fase Play-in e a chave vem depois (8.4-7)", () => {
    const partidas: Partida[] = [
      partida({
        id: 1,
        rodada: 1,
        mandanteId: 3,
        visitanteId: 6,
        golsMandante: 2,
        golsVisitante: 0,
      }),
      partida({
        id: 2,
        rodada: 1,
        mandanteId: 4,
        visitanteId: 5,
        golsMandante: 1,
        golsVisitante: 0,
      }),
      partida({ id: 3, rodada: 2, mandanteId: 1, visitanteId: 4, data: "2027-04-11" }),
      partida({ id: 4, rodada: 2, mandanteId: 2, visitanteId: 3, data: "2027-04-11" }),
      partida({ id: 5, rodada: 3, mandanteId: 1, visitanteId: 2, data: "2027-04-18" }),
    ];
    const fases = montarPlayoffsParaMostrar(partidas, nomes, 1, 1);
    expect(fases.map((f) => f.nome)).toEqual(["Play-in", "Semifinais", "Final"]);
    expect(fases[0]?.confrontos).toHaveLength(2);
    expect(fases[0]?.confrontos[0]).toMatchObject({ mandante: "Gama", visitante: "Zeta" });
  });

  it("com play-in e chave em ida e volta, as pernas não se misturam ao play-in (8.4-7)", () => {
    const partidas: Partida[] = [
      partida({ id: 1, rodada: 1, mandanteId: 1, visitanteId: 4 }),
      partida({ id: 2, rodada: 2, mandanteId: 2, visitanteId: 3, data: "2027-04-11" }),
      partida({ id: 3, rodada: 3, mandanteId: 3, visitanteId: 2, data: "2027-04-18" }),
      partida({ id: 4, rodada: 4, mandanteId: 1, visitanteId: 2, data: "2027-04-25" }),
    ];
    const fases = montarPlayoffsParaMostrar(partidas, nomes, 2, 1);
    expect(fases.map((f) => f.nome)).toEqual(["Play-in", "Semifinais", "Final"]);
    // Semifinal completa nas rodadas 2–3: um confronto com as 2 pernas.
    expect(fases[1]?.confrontos).toHaveLength(1);
    expect(fases[1]?.confrontos[0]?.jogos).toHaveLength(2);
  });

  it("com playoff de vagas, ele é a última fase e a final mantém o nome (8.8-3)", () => {
    const partidas: Partida[] = [
      partida({ id: 1, rodada: 1, mandanteId: 1, visitanteId: 4 }),
      partida({ id: 2, rodada: 2, mandanteId: 2, visitanteId: 3 }),
      partida({ id: 3, rodada: 3, mandanteId: 5, visitanteId: 8, data: "2027-04-18" }),
      partida({ id: 4, rodada: 4, mandanteId: 6, visitanteId: 7, data: "2027-04-25" }),
    ];
    const fases = montarPlayoffsParaMostrar(partidas, nomes, 1, 0, 2, 2);
    expect(fases.map((f) => f.nome)).toEqual(["Semifinais", "Final", "Playoffs de acesso"]);
    expect(fases[2]?.confrontos).toHaveLength(2);
    // Antes de o playoff ser gerado (só a chave, 2 rodadas), a final mantém o nome.
    const soChave = montarPlayoffsParaMostrar(partidas.slice(0, 2), nomes, 1, 0, 2, 2);
    expect(soChave.map((f) => f.nome)).toEqual(["Semifinais", "Final"]);
  });
});

describe("montarChaveDaCopa (copa nacional, 9.5)", () => {
  it("rodadas preliminares ganham o nome pela contagem real de clubes, não pela chave teórica", () => {
    const partidas: Partida[] = [
      partida({ id: 1, rodada: 1, mandanteId: 1, visitanteId: 2 }),
      // Rodada 5 = chave de 32 completa (16 confrontos, 32 clubes distintos).
      ...Array.from({ length: 16 }, (_, i) =>
        partida({ id: 100 + i, rodada: 5, mandanteId: 100 + i * 2, visitanteId: 101 + i * 2 }),
      ),
      partida({ id: 200, rodada: 9, mandanteId: 1, visitanteId: 3 }),
    ];

    const fases = montarChaveDaCopa(partidas, nomes);

    expect(fases.map((f) => f.nome)).toEqual(["Preliminar (2 clubes)", "Rodada de 32", "Final"]);
  });
});
