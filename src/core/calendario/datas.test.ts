import { describe, expect, it } from "vitest";
import {
  adicionarDias,
  compararDatas,
  diaDaSemana,
  diasEntre,
  montarData,
  primeiroDiaDaSemanaDoMes,
} from "./datas";

describe("adicionarDias", () => {
  it("soma e subtrai dias, passando por mês e ano", () => {
    expect(adicionarDias("2027-01-01", 1)).toBe("2027-01-02");
    expect(adicionarDias("2027-01-01", 31)).toBe("2027-02-01");
    expect(adicionarDias("2027-12-31", 1)).toBe("2028-01-01");
    expect(adicionarDias("2027-01-01", -1)).toBe("2026-12-31");
    expect(adicionarDias("2027-03-10", 0)).toBe("2027-03-10");
  });

  it("respeita o ano bissexto", () => {
    expect(adicionarDias("2028-02-28", 1)).toBe("2028-02-29");
    expect(adicionarDias("2027-02-28", 1)).toBe("2027-03-01");
  });

  it("recusa quantidade de dias não inteira", () => {
    expect(() => adicionarDias("2027-01-01", 1.5)).toThrow();
  });
});

describe("diasEntre e compararDatas", () => {
  it("conta os dias entre duas datas", () => {
    expect(diasEntre("2027-01-01", "2027-12-31")).toBe(364);
    expect(diasEntre("2028-01-01", "2028-12-31")).toBe(365);
    expect(diasEntre("2027-04-04", "2027-04-04")).toBe(0);
    expect(diasEntre("2027-04-10", "2027-04-04")).toBe(-6);
  });

  it("compara datas", () => {
    expect(compararDatas("2027-01-01", "2027-01-02")).toBeLessThan(0);
    expect(compararDatas("2027-01-02", "2027-01-01")).toBeGreaterThan(0);
    expect(compararDatas("2027-01-01", "2027-01-01")).toBe(0);
  });
});

describe("diaDaSemana e primeiroDiaDaSemanaDoMes", () => {
  it("acha o dia da semana", () => {
    expect(diaDaSemana("2027-01-01")).toBe(5);
    expect(diaDaSemana("2027-04-04")).toBe(0);
  });

  it("acha o primeiro domingo de abril", () => {
    expect(primeiroDiaDaSemanaDoMes(2027, 4, 0)).toBe("2027-04-04");
    expect(primeiroDiaDaSemanaDoMes(2028, 4, 0)).toBe("2028-04-02");
  });

  it("devolve o dia 1 quando ele já cai no dia pedido", () => {
    expect(primeiroDiaDaSemanaDoMes(2027, 4, 4)).toBe("2027-04-01");
  });

  it("recusa dia da semana fora de 0 a 6", () => {
    expect(() => primeiroDiaDaSemanaDoMes(2027, 4, 7)).toThrow();
  });
});

describe("validação de datas", () => {
  it("monta datas com zeros à esquerda", () => {
    expect(montarData(2027, 4, 1)).toBe("2027-04-01");
  });

  it("recusa formato errado e datas que não existem", () => {
    expect(() => adicionarDias("27-01-01", 1)).toThrow();
    expect(() => adicionarDias("2027-1-1", 1)).toThrow();
    expect(() => adicionarDias("2027-02-30", 1)).toThrow();
    expect(() => adicionarDias("2027-13-01", 1)).toThrow();
    expect(() => montarData(2027, 2, 29)).toThrow();
  });
});
