import { describe, expect, it } from "vitest";
import type { Jogador } from "../modelos/jogador";
import {
  AMPLITUDE_VOLATILIDADE,
  fatorTempoDeContrato,
  fatorVolatilidadeDoValor,
  idadeNaData,
  salarioSugerido,
  valorDeMercado,
} from "./valor-jogador";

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

  it("volatilidade: mesmo semestre = mesmo fator; oscila entre semestres dentro da amplitude (9.25)", () => {
    // Determinístico e estável dentro do semestre (jan e mar da mesma janela veem o mesmo valor).
    expect(fatorVolatilidadeDoValor(7, "2027-01-15")).toBe(
      fatorVolatilidadeDoValor(7, "2027-03-31"),
    );
    expect(valorDeMercado(jogadorLinha({ id: 7 }), 60, "2027-01-15")).toBe(
      valorDeMercado(jogadorLinha({ id: 7 }), 60, "2027-03-31"),
    );

    // Sempre dentro de [1-amplitude, 1+amplitude) e muda de semestre para alguém.
    let mudou = false;
    for (let id = 1; id <= 50; id++) {
      const fator = fatorVolatilidadeDoValor(id, "2027-08-01");
      expect(fator).toBeGreaterThanOrEqual(1 - AMPLITUDE_VOLATILIDADE);
      expect(fator).toBeLessThan(1 + AMPLITUDE_VOLATILIDADE);
      if (fator !== fatorVolatilidadeDoValor(id, "2027-02-01")) mudou = true;
    }
    expect(mudou).toBe(true);
  });

  it("fatorTempoDeContrato: fim próximo desconta, vínculo longo agrega (9.44)", () => {
    // ≤6 meses = 0,9 (vendedor pode perdê-lo de graça); ≥24 meses = 1,1.
    expect(fatorTempoDeContrato("2027-06-30", "2027-01-15")).toBe(0.9);
    expect(fatorTempoDeContrato("2029-01-15", "2027-01-15")).toBe(1.1);
    // Monotônico no meio (15 meses = 1,0) e sem contrato desconta.
    expect(fatorTempoDeContrato("2028-04-15", "2027-01-15")).toBeCloseTo(1.0, 5);
    expect(fatorTempoDeContrato("2028-06-15", "2027-01-15")).toBeGreaterThan(
      fatorTempoDeContrato("2027-08-15", "2027-01-15"),
    );
    expect(fatorTempoDeContrato(null, "2027-01-15")).toBe(0.9);
  });

  it("idadeNaData conta anos completos", () => {
    expect(idadeNaData("2000-06-15", "2027-01-01")).toBe(26);
    expect(idadeNaData("2000-06-15", "2027-06-15")).toBe(27);
  });
});
