import { describe, expect, it } from "vitest";
import type { LinhaClassificacao } from "../core/competicoes/classificacao";
import type { Competicao } from "../core/modelos/competicao";
import { criarBancoDeTeste } from "./banco-de-teste";
import {
  calcularMovimentacoes,
  calcularVagasDoEstadual,
  movimentacoesDasTemporadas,
} from "./acesso-rebaixamento";

function competicao(id: number, nome: string, nivel: number): Competicao {
  return { id, nome, tipo: "LIGA", nivel };
}

function linha(posicao: number, clubeId: number): LinhaClassificacao {
  return {
    posicao,
    clubeId,
    jogos: 0,
    vitorias: 0,
    empates: 0,
    derrotas: 0,
    golsPro: 0,
    golsContra: 0,
    saldo: 0,
    pontos: 0,
  };
}

function classificacao(clubeIds: readonly number[]): LinhaClassificacao[] {
  return clubeIds.map((clubeId, indice) => linha(indice + 1, clubeId));
}

const serieA = competicao(1, "Série A", 1);
const serieB = competicao(2, "Série B", 2);

describe("calcularMovimentacoes", () => {
  it("4 últimos da A descem e 4 primeiros da B sobem (20 clubes)", () => {
    const idsA = Array.from({ length: 20 }, (_, i) => i + 1);
    const idsB = Array.from({ length: 20 }, (_, i) => i + 21);

    const movimentacoes = calcularMovimentacoes([
      { competicao: serieA, classificacao: classificacao(idsA) },
      { competicao: serieB, classificacao: classificacao(idsB) },
    ]);

    expect(movimentacoes).toHaveLength(8);
    const descem = movimentacoes.filter((m) => m.origemId === serieA.id);
    const sobem = movimentacoes.filter((m) => m.origemId === serieB.id);
    expect(descem.map((m) => m.clubeId)).toEqual([17, 18, 19, 20]);
    expect(descem.every((m) => m.destinoId === serieB.id)).toBe(true);
    expect(sobem.map((m) => m.clubeId)).toEqual([21, 22, 23, 24]);
    expect(sobem.every((m) => m.destinoId === serieA.id)).toBe(true);
  });

  it("liga única: ninguém sobe nem desce", () => {
    const movimentacoes = calcularMovimentacoes([
      { competicao: serieA, classificacao: classificacao([1, 2, 3, 4, 5, 6, 7, 8]) },
    ]);

    expect(movimentacoes).toEqual([]);
  });

  it("cota maior que a liga: não movimenta", () => {
    const movimentacoes = calcularMovimentacoes(
      [
        { competicao: serieA, classificacao: classificacao([1, 2, 3]) },
        { competicao: serieB, classificacao: classificacao([4, 5, 6]) },
      ],
      4,
    );

    expect(movimentacoes).toEqual([]);
  });

  it("recusa cota inválida", () => {
    expect(() => calcularMovimentacoes([], 0)).toThrow();
    expect(() => calcularMovimentacoes([], 1.5)).toThrow();
  });

  it("cota congelada divergente do legado produz efeito observável (8.3)", () => {
    const idsA = Array.from({ length: 20 }, (_, i) => i + 1);
    const idsB = Array.from({ length: 20 }, (_, i) => i + 21);

    const movimentacoes = calcularMovimentacoes([
      { competicao: serieA, classificacao: classificacao(idsA), rebaixadosDiretos: 2 },
      { competicao: serieB, classificacao: classificacao(idsB), promovidosDiretos: 2 },
    ]);

    expect(movimentacoes).toHaveLength(4);
    const descem = movimentacoes.filter((m) => m.origemId === serieA.id);
    const sobem = movimentacoes.filter((m) => m.origemId === serieB.id);
    expect(descem.map((m) => m.clubeId)).toEqual([19, 20]);
    expect(sobem.map((m) => m.clubeId)).toEqual([21, 22]);
  });

  it("cota 0 na congelada: a liga não movimenta nessa direção", () => {
    const idsA = Array.from({ length: 20 }, (_, i) => i + 1);
    const idsB = Array.from({ length: 20 }, (_, i) => i + 21);

    const movimentacoes = calcularMovimentacoes([
      { competicao: serieA, classificacao: classificacao(idsA), rebaixadosDiretos: 0 },
      { competicao: serieB, classificacao: classificacao(idsB), promovidosDiretos: 0 },
    ]);

    expect(movimentacoes).toEqual([]);
  });

  it("recusa cota congelada inválida", () => {
    expect(() =>
      calcularMovimentacoes([
        { competicao: serieA, classificacao: classificacao([1, 2, 3, 4]), promovidosDiretos: -1 },
      ]),
    ).toThrow(/promoção/);
    expect(() =>
      calcularMovimentacoes([
        { competicao: serieA, classificacao: classificacao([1, 2, 3, 4]), rebaixadosDiretos: 1.5 },
      ]),
    ).toThrow(/rebaixamento/);
  });

  it("wrapper lê a regra congelada do banco; sem regra, cai no legado (fallback)", async () => {
    const banco = await criarBancoDeTeste();
    await banco.execute(
      "INSERT INTO competicoes (id, nome, tipo, nivel) VALUES (1, 'Série A', 'LIGA', 1)",
    );
    await banco.execute(
      "INSERT INTO competicoes (id, nome, tipo, nivel) VALUES (2, 'Série B', 'LIGA', 2)",
    );
    await banco.execute(
      "INSERT INTO temporadas (id, competicao_id, ano, status) VALUES (1, 1, 2027, 'EM_ANDAMENTO')",
    );
    await banco.execute(
      "INSERT INTO temporadas (id, competicao_id, ano, status) VALUES (2, 2, 2027, 'EM_ANDAMENTO')",
    );
    // Série A com regra congelada divergente (2/2); Série B sem regra (legado 4).
    await banco.execute(
      `INSERT INTO regras_acesso_rebaixamento
         (temporada_id, promovidos_diretos, rebaixados_diretos, participantes_playoff_acesso, participantes_playoff_permanencia)
       VALUES (1, 2, 2, 0, 0)`,
    );

    const idsA = Array.from({ length: 20 }, (_, i) => i + 1);
    const idsB = Array.from({ length: 20 }, (_, i) => i + 21);
    const temporadasAtuais = [
      { competicao: serieA, temporada: { id: 1 } },
      { competicao: serieB, temporada: { id: 2 } },
    ];
    const classificacoes = [
      { competicao: serieA, classificacao: classificacao(idsA) },
      { competicao: serieB, classificacao: classificacao(idsB) },
    ];

    const movimentacoes = await movimentacoesDasTemporadas(
      async () => banco,
      temporadasAtuais,
      classificacoes,
    );

    // A (regra 2/2): só 2 descem. B (legado 4): só 4 sobem... mas o upstream
    // de B é A, que recebe 2 — a cota de subida é da própria B (legado 4).
    const descem = movimentacoes.filter((m) => m.origemId === serieA.id);
    const sobem = movimentacoes.filter((m) => m.origemId === serieB.id);
    expect(descem.map((m) => m.clubeId)).toEqual([19, 20]);
    expect(sobem.map((m) => m.clubeId)).toEqual([21, 22, 23, 24]);
  });
});

describe("calcularVagasDoEstadual (9.27)", () => {
  it("só os primeiros sem divisão ganham vaga; quem tem divisão é pulado sem consumir vaga", () => {
    // Classificação: 1º e 2º têm divisão (pulados), 3º/4º sem divisão pegam as 2 vagas.
    const movimentacoes = calcularVagasDoEstadual(
      classificacao([10, 11, 12, 13, 14]),
      new Set([10, 11]),
      2,
      99,
      4,
    );
    expect(movimentacoes).toEqual([
      { clubeId: 12, origemId: 99, destinoId: 4 },
      { clubeId: 13, origemId: 99, destinoId: 4 },
    ]);
  });

  it("sem elegíveis ou sem vagas: ninguém se move; vagas inválidas recusam", () => {
    expect(calcularVagasDoEstadual(classificacao([1, 2]), new Set([1, 2]), 2, 99, 4)).toEqual([]);
    expect(calcularVagasDoEstadual(classificacao([1, 2]), new Set(), 0, 99, 4)).toEqual([]);
    expect(() => calcularVagasDoEstadual([], new Set(), -1, 99, 4)).toThrow(/vagas/);
  });

  it("estadual não entra na escada de ligas do wrapper", async () => {
    const banco = await criarBancoDeTeste();
    const estadual: Competicao = { id: 9, nome: "Estadual", tipo: "ESTADUAL", nivel: null };
    const movimentacoes = await movimentacoesDasTemporadas(
      async () => banco,
      [
        { competicao: serieA, temporada: { id: 1 } },
        { competicao: estadual, temporada: { id: 9 } },
      ],
      [
        { competicao: serieA, classificacao: classificacao([1, 2, 3, 4]) },
        { competicao: estadual, classificacao: classificacao([5, 6, 7, 8]) },
      ],
    );
    // Liga única: sem movimentação — e nada sai do estadual pela escada.
    expect(movimentacoes).toEqual([]);
  });
});
