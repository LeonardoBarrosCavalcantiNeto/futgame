import { describe, expect, it } from "vitest";
import type { Jogador } from "../modelos/jogador";
import { idadeNaData, salarioSugerido, valorDeMercado } from "./valor-jogador";

function jogadorLinha(parcial: Partial<Jogador>): Jogador {
  return {
    id: 1,
    nome: "Teste",
    dataNascimento: "2000-01-01",
    nacionalidade: "Brasil",
    pe: "D",
    potencial: 70,
    contrato: null,
    posicao: "ATA",
    atributos: {
      ritmo: 70,
      finalizacao: 70,
      passe: 70,
      drible: 70,
      defesa: 70,
      fisico: 70,
    },
    ...parcial,
  } as Jogador;
}

describe("valorDeMercado", () => {
  it("jogador melhor vale mais; reputação maior encarece; mais velho desvaloriza", () => {
    const fraco = jogadorLinha({ id: 1 });
    const forte = jogadorLinha({
      id: 2,
      atributos: { ritmo: 90, finalizacao: 90, passe: 90, drible: 90, defesa: 90, fisico: 90 },
    });

    expect(valorDeMercado(forte, 60, "2027-01-01")).toBeGreaterThan(
      valorDeMercado(fraco, 60, "2027-01-01"),
    );
    expect(valorDeMercado(fraco, 85, "2027-01-01")).toBeGreaterThan(
      valorDeMercado(fraco, 50, "2027-01-01"),
    );

    const jovem = jogadorLinha({ id: 3, dataNascimento: "2004-01-01" });
    const velho = jogadorLinha({ id: 4, dataNascimento: "1990-01-01" });
    expect(valorDeMercado(jovem, 60, "2027-01-01")).toBeGreaterThan(
      valorDeMercado(velho, 60, "2027-01-01"),
    );
  });

  it("salário sugerido cresce com o valor (0,5% ao mês, calibrado)", () => {
    expect(salarioSugerido(1_000_000)).toBe(5000);
    expect(salarioSugerido(1_000_000)).toBeGreaterThan(salarioSugerido(100_000));
    expect(salarioSugerido(0)).toBe(0);
  });

  it("idadeNaData conta anos completos", () => {
    expect(idadeNaData("2000-06-15", "2027-01-01")).toBe(26);
    expect(idadeNaData("2000-06-15", "2027-06-15")).toBe(27);
  });
});
