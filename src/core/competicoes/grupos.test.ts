import { describe, expect, it } from "vitest";
import type { ResultadoJogo } from "./classificacao";
import {
  classificacaoDoGrupo,
  classificadosDoGrupo,
  gerarRodadasDeGrupos,
  melhoresColocadosPorPosicao,
  sortearGrupos,
} from "./grupos";

const clubes = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe("sortearGrupos", () => {
  it("32 clubes em 8 grupos de 4, sem repetir ninguém e determinístico", () => {
    const grupos = sortearGrupos(clubes(32), 8, 42);
    expect(grupos).toHaveLength(8);
    for (const grupo of grupos) expect(grupo).toHaveLength(4);
    expect(new Set(grupos.flat()).size).toBe(32);
    expect(sortearGrupos(clubes(32), 8, 42)).toEqual(grupos);
    expect(sortearGrupos(clubes(32), 8, 43)).not.toEqual(grupos);
  });

  it("tamanhos podem diferir em no máximo um (10 em 3 grupos = 4/3/3)", () => {
    const tamanhos = sortearGrupos(clubes(10), 3, 1).map((g) => g.length);
    expect([...tamanhos].sort()).toEqual([3, 3, 4]);
  });

  it("rejeita repetidos e grupos inválidos", () => {
    expect(() => sortearGrupos([1, 1, 2], 2, 1)).toThrow(/repetidos/);
    expect(() => sortearGrupos(clubes(4), 0, 1)).toThrow(/grupos/);
    expect(() => sortearGrupos(clubes(4), 5, 1)).toThrow(/mais grupos do que clubes/);
  });
});

describe("gerarRodadasDeGrupos", () => {
  it("16 clubes em 4 grupos, turno único: 3 rodadas globais de 8 jogos", () => {
    const grupos = sortearGrupos(clubes(16), 4, 7);
    const rodadas = gerarRodadasDeGrupos(grupos, 1);
    expect(rodadas).toHaveLength(3);
    for (const rodada of rodadas) expect(rodada).toHaveLength(8);
    // Cada par dentro do grupo se enfrenta uma vez; ninguém cruza grupos.
    const grupoDe = new Map<number, number>();
    grupos.forEach((grupo, indice) => grupo.forEach((clube) => grupoDe.set(clube, indice)));
    for (const rodada of rodadas) {
      for (const jogo of rodada) {
        expect(grupoDe.get(jogo.casa)).toBe(grupoDe.get(jogo.fora));
      }
    }
  });

  it("turno e returno por grupo dobra as rodadas globais", () => {
    const grupos = sortearGrupos(clubes(16), 4, 7);
    expect(gerarRodadasDeGrupos(grupos, 2)).toHaveLength(6);
  });
});

describe("classificação por grupos", () => {
  const jogos: ResultadoJogo[] = [
    { casa: 1, fora: 2, golsCasa: 2, golsFora: 0 },
    { casa: 3, fora: 4, golsCasa: 1, golsFora: 1 },
    { casa: 1, fora: 3, golsCasa: 1, golsFora: 0 },
    { casa: 2, fora: 4, golsCasa: 3, golsFora: 1 },
    { casa: 1, fora: 4, golsCasa: 0, golsFora: 0 },
    { casa: 2, fora: 3, golsCasa: 2, golsFora: 2 },
    // Jogo de outro grupo não pode vazar para esta tabela:
    { casa: 1, fora: 99, golsCasa: 9, golsFora: 0 },
  ];

  it("classifica só com jogos do grupo e pega os 2 primeiros", () => {
    const tabela = classificacaoDoGrupo([1, 2, 3, 4], jogos);
    expect(tabela.map((l) => l.clubeId)).toEqual([1, 2, 3, 4]);
    expect(classificadosDoGrupo(tabela, 2).map((l) => l.clubeId)).toEqual([1, 2]);
  });

  it("melhores terceiros: ordena por pontos/vitórias/saldo entre grupos", () => {
    const grupoA = classificacaoDoGrupo([1, 2, 3, 4], jogos);
    const grupoB = classificacaoDoGrupo(
      [5, 6, 7, 8],
      [
        { casa: 5, fora: 6, golsCasa: 1, golsFora: 0 },
        { casa: 7, fora: 8, golsCasa: 0, golsFora: 0 },
        { casa: 5, fora: 7, golsCasa: 2, golsFora: 0 },
        { casa: 6, fora: 8, golsCasa: 1, golsFora: 1 },
        { casa: 5, fora: 8, golsCasa: 1, golsFora: 0 },
        { casa: 6, fora: 7, golsCasa: 0, golsFora: 0 },
      ],
    );
    // Terceiros: A = clube 3, B = clube 6 (ou 7 pelo desempate da tabela).
    const terceiros = melhoresColocadosPorPosicao([grupoA, grupoB], 3, 2);
    expect(terceiros).toHaveLength(2);
    expect(terceiros[0]!.pontos).toBeGreaterThanOrEqual(terceiros[1]!.pontos);
    expect(melhoresColocadosPorPosicao([grupoA, grupoB], 3, 1)).toHaveLength(1);
  });
});
