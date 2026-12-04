import { describe, expect, it } from "vitest";
import { Aleatorio } from "../aleatorio";
import { calcularClassificacao, type ResultadoJogo } from "./classificacao";
import { gerarTurnoEReturno } from "./round-robin";

function jogo(casa: number, fora: number, golsCasa: number, golsFora: number): ResultadoJogo {
  return { casa, fora, golsCasa, golsFora };
}

function ordem(clubes: number[], jogos: ResultadoJogo[]): number[] {
  return calcularClassificacao(clubes, jogos).map((linha) => linha.clubeId);
}

describe("calcularClassificacao", () => {
  it("sem jogos, deixa todos zerados na ordem dos ids", () => {
    const tabela = calcularClassificacao([3, 1, 2], []);
    expect(tabela.map((l) => l.clubeId)).toEqual([1, 2, 3]);
    expect(tabela.map((l) => l.posicao)).toEqual([1, 2, 3]);
    for (const linha of tabela) {
      expect(linha).toMatchObject({ jogos: 0, pontos: 0, saldo: 0, golsPro: 0, golsContra: 0 });
    }
  });

  it("conta jogos, resultados, gols, saldo e pontos (3 por vitória, 1 por empate)", () => {
    const tabela = calcularClassificacao([1, 2], [jogo(1, 2, 3, 1), jogo(2, 1, 0, 0)]);
    expect(tabela[0]).toEqual({
      posicao: 1,
      clubeId: 1,
      jogos: 2,
      vitorias: 1,
      empates: 1,
      derrotas: 0,
      golsPro: 3,
      golsContra: 1,
      saldo: 2,
      pontos: 4,
    });
    expect(tabela[1]).toEqual({
      posicao: 2,
      clubeId: 2,
      jogos: 2,
      vitorias: 0,
      empates: 1,
      derrotas: 1,
      golsPro: 1,
      golsContra: 3,
      saldo: -2,
      pontos: 1,
    });
  });

  it("ordena por pontos", () => {
    expect(ordem([1, 2, 3], [jogo(3, 1, 1, 0), jogo(3, 2, 2, 0), jogo(1, 2, 1, 0)])).toEqual([
      3, 1, 2,
    ]);
  });

  it("desempata por vitórias antes do saldo", () => {
    // Clube 1: uma vitória (3 pontos). Clube 2: três empates (3 pontos).
    const jogos = [jogo(1, 3, 1, 0), jogo(2, 4, 0, 0), jogo(2, 5, 0, 0), jogo(2, 6, 0, 0)];
    expect(ordem([1, 2, 3, 4, 5, 6], jogos)).toEqual([1, 2, 4, 5, 6, 3]);
  });

  it("desempata por saldo de gols", () => {
    // Clubes 2 e 1 têm uma vitória cada; a do clube 2 foi por 3 a 0.
    expect(ordem([1, 2, 3, 4], [jogo(2, 3, 3, 0), jogo(1, 4, 1, 0)])).toEqual([2, 1, 4, 3]);
  });

  it("desempata por gols pró quando o saldo também empata", () => {
    // Saldo +1 para os dois, mas o clube 2 fez 2 gols e o clube 1 fez 1.
    expect(ordem([1, 2, 3, 4], [jogo(2, 3, 2, 1), jogo(1, 4, 1, 0)])).toEqual([2, 1, 3, 4]);
  });

  it("desempata pelo confronto direto quando tudo o mais empata", () => {
    // Clubes 1 e 2 empatam em pontos, vitórias, saldo e gols pró; o 2 venceu o confronto direto.
    const jogos = [jogo(1, 2, 0, 1), jogo(1, 3, 1, 0), jogo(2, 4, 0, 1), jogo(3, 4, 0, 1)];
    expect(ordem([1, 2, 3, 4], jogos)).toEqual([4, 2, 1, 3]);
  });

  it("recusa um jogo com clube que não está na competição", () => {
    expect(() => calcularClassificacao([1, 2], [jogo(1, 9, 1, 0)])).toThrow();
  });

  it("fecha as contas de uma temporada de 38 rodadas com 20 clubes", () => {
    const clubes = Array.from({ length: 20 }, (_, i) => i + 1);
    const aleatorio = new Aleatorio(42);
    const jogos = gerarTurnoEReturno(clubes).flatMap((rodada) =>
      rodada.map(({ casa, fora }) =>
        jogo(casa, fora, aleatorio.inteiro(0, 4), aleatorio.inteiro(0, 3)),
      ),
    );
    expect(jogos).toHaveLength(380);

    const tabela = calcularClassificacao(clubes, jogos);
    expect(tabela).toHaveLength(20);
    for (const linha of tabela) {
      expect(linha.jogos).toBe(38);
      expect(linha.vitorias + linha.empates + linha.derrotas).toBe(38);
      expect(linha.pontos).toBe(linha.vitorias * 3 + linha.empates);
      expect(linha.saldo).toBe(linha.golsPro - linha.golsContra);
    }

    const soma = (campo: "vitorias" | "derrotas" | "golsPro" | "golsContra"): number =>
      tabela.reduce((total, linha) => total + linha[campo], 0);
    expect(soma("vitorias")).toBe(soma("derrotas"));
    expect(soma("golsPro")).toBe(soma("golsContra"));

    for (let i = 1; i < tabela.length; i++) {
      expect(tabela[i - 1]?.pontos).toBeGreaterThanOrEqual(tabela[i]?.pontos ?? 0);
    }
  });
});
