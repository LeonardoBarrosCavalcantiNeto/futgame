import { describe, expect, it } from "vitest";
import {
  bilheteriaDoJogo,
  CUSTO_FIXO_PARTIDA,
  mesesEncerradosEntre,
  patrocinioMensal,
  PREMIO_CAMPEAO_COPA,
  premiacaoDaCopa,
  premiacaoDeLiga,
  premiacaoDoResultado,
} from "./receitas";

describe("receitas de partida", () => {
  it("clube maior tem bilheteria maior", () => {
    expect(bilheteriaDoJogo(85)).toBeGreaterThan(bilheteriaDoJogo(55));
    expect(bilheteriaDoJogo(50)).toBe(80000);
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

  it("premiação de liga e da Copa (campeão cheio, vice metade)", () => {
    expect(premiacaoDeLiga(1, 1)).toBe(2000000);
    expect(premiacaoDeLiga(1, 2)).toBe(1000000);
    expect(premiacaoDeLiga(2, 1)).toBe(800000);
    expect(premiacaoDeLiga(1, 3)).toBe(0);
    expect(premiacaoDaCopa(true)).toBe(PREMIO_CAMPEAO_COPA);
    expect(premiacaoDaCopa(false)).toBe(Math.round(PREMIO_CAMPEAO_COPA / 2));
  });

  it("premiação por resultado", () => {
    expect(premiacaoDoResultado(2, 0)).toBe(40000);
    expect(premiacaoDoResultado(1, 1)).toBe(15000);
    expect(premiacaoDoResultado(0, 2)).toBe(0);
    expect(CUSTO_FIXO_PARTIDA).toBe(15000);
  });
});
