import { describe, expect, it } from "vitest";
import type { Jogador } from "../modelos/jogador";
import { calcularOvr } from "../ovr/calcular-ovr";
import { evoluirJogador, idadeNaData } from "./evolucao";

function jogadorLinha(parcial: Partial<Jogador>): Jogador {
  return {
    id: 1,
    nome: "Teste",
    dataNascimento: "2004-01-01",
    nacionalidade: "Brasil",
    pe: "D",
    potencial: 80,
    contrato: null,
    posicao: "ATA",
    atributos: {
      ritmo: 60,
      finalizacao: 60,
      passe: 60,
      drible: 60,
      defesa: 60,
      fisico: 60,
    },
    ...parcial,
  } as Jogador;
}

describe("evoluirJogador", () => {
  it("jovem com minutagem sobe em direção ao potencial (sem passar dele)", () => {
    const antes = jogadorLinha({});
    const depois = evoluirJogador(antes, 1500, "2027-01-01");

    expect(calcularOvr(depois)).toBeGreaterThan(calcularOvr(antes));
    expect(calcularOvr(depois)).toBeLessThanOrEqual(80);
  });

  it("jovem sem minutagem não evolui", () => {
    const antes = jogadorLinha({});
    const depois = evoluirJogador(antes, 0, "2027-01-01");
    expect(depois).toEqual(antes);
  });

  it("veterano cai: físico cai mais que o técnico", () => {
    const antes = jogadorLinha({
      dataNascimento: "1993-01-01", // 34 anos em 2027
      atributos: {
        ritmo: 80,
        finalizacao: 80,
        passe: 80,
        drible: 80,
        defesa: 80,
        fisico: 80,
      },
    });
    const depois = evoluirJogador(antes, 1500, "2027-01-01");

    expect(depois.posicao === "ATA" && depois.atributos.ritmo).toBeLessThan(80);
    if (depois.posicao === "ATA") {
      expect(depois.atributos.ritmo).toBeLessThan(depois.atributos.passe);
    }
  });

  it("idadeNaData conta anos completos", () => {
    expect(idadeNaData("2000-06-15", "2027-01-01")).toBe(26);
  });
});
