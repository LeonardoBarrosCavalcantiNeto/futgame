import { describe, expect, it } from "vitest";
import type { Jogador } from "../../core/modelos/jogador";
import { montarDetalhe, rotuloDoPe } from "./detalhe-jogador";

const base = {
  id: 1,
  nome: "Teste",
  dataNascimento: "2000-06-15",
  nacionalidade: "Brasil",
  pe: "E" as const,
  potencial: 80,
  contrato: {
    id: 1,
    clubeId: 1,
    salario: 5000,
    dataInicio: "2027-01-01",
    dataFim: "2028-12-31",
  },
};

describe("rotuloDoPe", () => {
  it("traduz os três pés", () => {
    expect(rotuloDoPe("D")).toBe("Destro");
    expect(rotuloDoPe("E")).toBe("Canhoto");
    expect(rotuloDoPe("A")).toBe("Ambidestro");
  });
});

describe("montarDetalhe", () => {
  it("jogador de linha: OVR, idade, contrato e os seis atributos de linha", () => {
    const jogador: Jogador = {
      ...base,
      posicao: "ATA",
      atributos: {
        ritmo: 90,
        finalizacao: 80,
        passe: 70,
        drible: 85,
        defesa: 30,
        fisico: 75,
      },
    };

    const detalhe = montarDetalhe(jogador, "2027-01-01");

    expect(detalhe.idade).toBe(26);
    expect(detalhe.statusContrato).toBe("Até 2028-12-31");
    expect(detalhe.peRotulo).toBe("Canhoto");
    expect(detalhe.ovr).toBeGreaterThan(0);
    expect(detalhe.atributos).toEqual([
      { rotulo: "Ritmo", valor: 90 },
      { rotulo: "Finalização", valor: 80 },
      { rotulo: "Passe", valor: 70 },
      { rotulo: "Drible", valor: 85 },
      { rotulo: "Defesa", valor: 30 },
      { rotulo: "Físico", valor: 75 },
    ]);
  });

  it("goleiro: usa os atributos de goleiro", () => {
    const jogador: Jogador = {
      ...base,
      posicao: "GOL",
      atributos: {
        elasticidade: 88,
        manejo: 82,
        chute: 70,
        reflexos: 91,
        velocidade: 77,
        posicionamento: 84,
      },
    };

    const detalhe = montarDetalhe(jogador, "2027-01-01");

    expect(detalhe.atributos).toEqual([
      { rotulo: "Elasticidade", valor: 88 },
      { rotulo: "Manejo", valor: 82 },
      { rotulo: "Chute", valor: 70 },
      { rotulo: "Reflexos", valor: 91 },
      { rotulo: "Velocidade", valor: 77 },
      { rotulo: "Posicionamento", valor: 84 },
    ]);
  });

  it("sem contrato: status 'Sem contrato'", () => {
    const jogador: Jogador = {
      ...base,
      contrato: null,
      posicao: "MC",
      atributos: {
        ritmo: 60,
        finalizacao: 60,
        passe: 60,
        drible: 60,
        defesa: 60,
        fisico: 60,
      },
    };

    expect(montarDetalhe(jogador, "2027-01-01").statusContrato).toBe("Sem contrato");
  });
});
