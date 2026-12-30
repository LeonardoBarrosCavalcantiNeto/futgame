import { describe, expect, it } from "vitest";
import {
  bilheteriaDoJogo,
  bilheteriaDoJogoComPublico,
  CUSTO_FIXO_PARTIDA,
  fatorPatrocinioPorPosicao,
  publicoEsperado,
  mesesEncerradosEntre,
  patrocinioMensal,
  premiacaoDeLiga,
  premiacaoPorFaseDaCopa,
  premiacaoDoResultado,
} from "./receitas";

describe("receitas de partida", () => {
  it("clube maior tem bilheteria maior", () => {
    expect(bilheteriaDoJogo(85)).toBeGreaterThan(bilheteriaDoJogo(55));
    expect(bilheteriaDoJogo(50)).toBe(80000);
  });

  it("com capacidade, a bilheteria sai do público esperado (9.11)", () => {
    // Rep. 50 ocupa 60% da casa; rep. 85, ~85%.
    expect(publicoEsperado(20000, 50)).toBe(12000);
    expect(publicoEsperado(30000, 85)).toBe(25350);
    expect(bilheteriaDoJogoComPublico(50, 20000)).toBe(108000);
    expect(bilheteriaDoJogoComPublico(85, 30000)).toBe(228000);
    expect(bilheteriaDoJogoComPublico(85, 60000)).toBeGreaterThan(
      bilheteriaDoJogoComPublico(85, 30000),
    );
    // Sem capacidade declarada, vale a fórmula histórica.
    expect(bilheteriaDoJogoComPublico(85, null)).toBe(bilheteriaDoJogo(85));
    expect(bilheteriaDoJogoComPublico(85, 0)).toBe(bilheteriaDoJogo(85));
  });

  it("fator de patrocínio pela posição: topo valoriza, fundo desvaloriza (9.19)", () => {
    expect(fatorPatrocinioPorPosicao(1, 20)).toBe(1.2);
    expect(fatorPatrocinioPorPosicao(5, 20)).toBe(1.1);
    expect(fatorPatrocinioPorPosicao(10, 20)).toBe(1.0);
    expect(fatorPatrocinioPorPosicao(18, 20)).toBe(0.9);
    // Monotônico: campeão nunca recebe menos que a lanterna.
    expect(fatorPatrocinioPorPosicao(1, 20)).toBeGreaterThan(fatorPatrocinioPorPosicao(20, 20));
  });

  it("meses encerrados entre duas datas", () => {
    expect(mesesEncerradosEntre("2027-01-05", "2027-01-20")).toEqual([]);
    expect(mesesEncerradosEntre("2027-01-15", "2027-02-01")).toEqual(["2027-01"]);
    expect(mesesEncerradosEntre("2027-01-15", "2027-03-02")).toEqual(["2027-01", "2027-02"]);
    expect(mesesEncerradosEntre("2027-12-31", "2028-01-01")).toEqual(["2027-12"]);
  });

  it("patrocínio mensal cresce com a reputação", () => {
    expect(patrocinioMensal(85)).toBeGreaterThan(patrocinioMensal(55));
    expect(patrocinioMensal(50)).toBe(50000);
  });

  it("premiação de liga por posição; Copa paga por fase vencida (9.30)", () => {
    expect(premiacaoDeLiga(1, 1)).toBe(2000000);
    expect(premiacaoDeLiga(1, 2)).toBe(1000000);
    expect(premiacaoDeLiga(2, 1)).toBe(800000);
    // Parcelas dobram por fase até o teto; quem cai não recebe a da queda.
    expect(premiacaoPorFaseDaCopa(0)).toBe(50000);
    expect(premiacaoPorFaseDaCopa(1)).toBe(100000);
    expect(premiacaoPorFaseDaCopa(2)).toBe(200000);
    expect(premiacaoPorFaseDaCopa(3)).toBe(400000);
    expect(premiacaoPorFaseDaCopa(4)).toBe(800000);
    expect(premiacaoPorFaseDaCopa(9)).toBe(800000);
    expect(premiacaoPorFaseDaCopa(-1)).toBe(0);
  });

  it("premiação de liga por posição: faixas com decaimento leve dentro da faixa (8.2B-4)", () => {
    // Série A (base 2M): 1º cheio, 2º metade, 3º–6º de 40% da base caindo
    // 10% por posição, 7º–12º de 25%, 13º–20º de 12,5%, 21º+ piso de 5%.
    expect(premiacaoDeLiga(1, 3)).toBe(800000);
    expect(premiacaoDeLiga(1, 4)).toBe(720000);
    expect(premiacaoDeLiga(1, 6)).toBe(583000);
    expect(premiacaoDeLiga(1, 7)).toBe(500000);
    expect(premiacaoDeLiga(1, 12)).toBe(295000);
    expect(premiacaoDeLiga(1, 13)).toBe(250000);
    expect(premiacaoDeLiga(1, 20)).toBe(120000);
    expect(premiacaoDeLiga(1, 21)).toBe(100000);
    // Série B/C (base 800k) escala pela mesma fração da base.
    expect(premiacaoDeLiga(2, 2)).toBe(400000);
    expect(premiacaoDeLiga(2, 3)).toBe(320000);
    expect(premiacaoDeLiga(2, 20)).toBe(48000);
    // Além da última faixa não premia; a curva é não-crescente em todo o topo.
    expect(premiacaoDeLiga(1, 41)).toBe(0);
    let anterior = Infinity;
    for (let posicao = 1; posicao <= 40; posicao++) {
      const valor = premiacaoDeLiga(1, posicao);
      expect(valor).toBeLessThanOrEqual(anterior);
      anterior = valor;
    }
  });

  it("premiação por resultado", () => {
    expect(premiacaoDoResultado(2, 0)).toBe(40000);
    expect(premiacaoDoResultado(1, 1)).toBe(15000);
    expect(premiacaoDoResultado(0, 2)).toBe(0);
    expect(CUSTO_FIXO_PARTIDA).toBe(15000);
  });
});
