import { describe, expect, it } from "vitest";
import type { Jogador } from "../../core/modelos/jogador";
import { calcularIdade, montarElenco, statusDoContrato } from "./elenco";

function jogadorLinha(parcial: Record<string, unknown>): Jogador {
  return {
    id: 1,
    nome: "Teste",
    dataNascimento: "2000-01-01",
    nacionalidade: "Brasil",
    pe: "D",
    potencial: 70,
    contrato: {
      id: 1,
      clubeId: 1,
      salario: 1000,
      dataInicio: "2027-01-01",
      dataFim: "2028-12-31",
    },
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

describe("calcularIdade", () => {
  it("conta anos completos na data de referência", () => {
    expect(calcularIdade("2000-01-01", "2027-01-01")).toBe(27);
    expect(calcularIdade("2000-06-15", "2027-01-01")).toBe(26);
    expect(calcularIdade("2000-06-15", "2027-06-15")).toBe(27);
    expect(calcularIdade("2030-01-01", "2027-01-01")).toBeLessThan(0);
  });
});

describe("statusDoContrato", () => {
  it("descreve sem contrato, expirado, vencendo e vigente", () => {
    expect(statusDoContrato(jogadorLinha({ contrato: null }), "2027-01-01")).toBe("Sem contrato");
    expect(
      statusDoContrato(
        jogadorLinha({
          contrato: {
            id: 1,
            clubeId: 1,
            salario: 1000,
            dataInicio: "2025-01-01",
            dataFim: "2026-12-31",
          },
        }),
        "2027-01-01",
      ),
    ).toBe("Expirado");
    expect(
      statusDoContrato(
        jogadorLinha({
          contrato: {
            id: 1,
            clubeId: 1,
            salario: 1000,
            dataInicio: "2027-01-01",
            dataFim: "2027-06-30",
          },
        }),
        "2027-01-01",
      ),
    ).toBe("Vence em 2027-06-30");
    expect(statusDoContrato(jogadorLinha({}), "2027-01-01")).toBe("Até 2028-12-31");
  });
});

describe("montarElenco", () => {
  it("agrupa por setor, ordena por OVR e marca quem está na escalação", () => {
    const elenco = montarElenco(
      [
        jogadorLinha({ id: 2, nome: "Fraco", posicao: "ATA" }),
        jogadorLinha({ id: 1, nome: "Fortão", posicao: "ATA" }),
        jogadorLinha({
          id: 3,
          nome: "Muralha",
          posicao: "GOL",
          atributos: {
            elasticidade: 90,
            manejo: 90,
            chute: 90,
            reflexos: 90,
            velocidade: 90,
            posicionamento: 90,
          } as Jogador["atributos"],
        }),
      ],
      "2027-01-01",
      new Set([1]),
    );

    expect(elenco.map((g) => g.titulo)).toEqual(["Goleiros", "Defensores", "Meio-campo", "Ataque"]);
    const ataque = elenco.find((g) => g.titulo === "Ataque");
    expect(ataque?.jogadores.map((j) => j.jogador.nome)).toEqual(["Fortão", "Fraco"]);
    expect(ataque?.jogadores[0]?.naEscalacao).toBe(true);
    expect(ataque?.jogadores[1]?.naEscalacao).toBe(false);
    expect(elenco[0]?.jogadores[0]?.jogador.nome).toBe("Muralha");
  });

  it("devolve os quatro grupos mesmo sem jogadores", () => {
    const elenco = montarElenco([], "2027-01-01");
    expect(elenco).toHaveLength(4);
    expect(elenco.every((g) => g.jogadores.length === 0)).toBe(true);
  });
});
