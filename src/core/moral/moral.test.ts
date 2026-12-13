import { describe, expect, it } from "vitest";
import type { Jogador } from "../modelos/jogador";
import { calcularMoral, fatorDeRendimento, MORAL_NEUTRA } from "./moral";

function jogadorLinha(parcial: Partial<Jogador>): Jogador {
  return {
    id: 1,
    nome: "Teste",
    dataNascimento: "2000-01-01",
    nacionalidade: "Brasil",
    pe: "D",
    potencial: 70,
    contrato: { id: 1, clubeId: 1, salario: 1000, dataInicio: "2027-01-01", dataFim: "2028-01-01" },
    posicao: "ATA",
    atributos: { ritmo: 70, finalizacao: 70, passe: 70, drible: 70, defesa: 70, fisico: 70 },
    ...parcial,
  } as Jogador;
}

describe("moral", () => {
  it("titular bem pago após vitória tem moral alta; reserva mal pago após derrota, baixa", () => {
    const titular = calcularMoral({
      jogador: jogadorLinha({}),
      minutosNaTemporada: 1500,
      ultimoResultado: "V",
      salarioEsperado: 1000,
    });
    const reserva = calcularMoral({
      jogador: jogadorLinha({
        contrato: {
          id: 1,
          clubeId: 1,
          salario: 200,
          dataInicio: "2027-01-01",
          dataFim: "2028-01-01",
        },
      }),
      minutosNaTemporada: 0,
      ultimoResultado: "D",
      salarioEsperado: 1000,
    });

    expect(titular).toBeGreaterThan(MORAL_NEUTRA);
    expect(reserva).toBeLessThan(MORAL_NEUTRA);
    expect(fatorDeRendimento(titular)).toBeGreaterThan(1);
    expect(fatorDeRendimento(reserva)).toBeLessThan(1);
  });

  it("fator neutro na moral 50", () => {
    expect(fatorDeRendimento(50)).toBeCloseTo(0.975);
  });
});
