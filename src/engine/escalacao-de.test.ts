import { describe, expect, it } from "vitest";
import type { Jogador } from "../core/modelos/jogador";
import { escalacaoDeIds, validarEscalacao } from "./escalacao-de";

function jogadorLinha(id: number, posicao: Jogador["posicao"], nome = `J${id}`): Jogador {
  const base = {
    id,
    nome,
    dataNascimento: "2000-01-01",
    nacionalidade: "Brasil",
    pe: "D" as const,
    potencial: 70,
    contrato: null,
  };
  if (posicao === "GOL") {
    return {
      ...base,
      posicao,
      atributos: {
        elasticidade: 70,
        manejo: 70,
        chute: 70,
        reflexos: 70,
        velocidade: 70,
        posicionamento: 70,
      },
    };
  }
  return {
    ...base,
    posicao,
    atributos: {
      ritmo: 70,
      finalizacao: 70,
      passe: 70,
      drible: 70,
      defesa: 70,
      fisico: 70,
    },
  };
}

const elenco: Jogador[] = [
  jogadorLinha(1, "GOL"),
  jogadorLinha(2, "GOL"),
  jogadorLinha(3, "ZAG"),
  jogadorLinha(4, "ZAG"),
  jogadorLinha(5, "ZAG"),
  jogadorLinha(6, "ZAG"),
  jogadorLinha(7, "LD"),
  jogadorLinha(8, "LE"),
  jogadorLinha(9, "VOL"),
  jogadorLinha(10, "MC"),
  jogadorLinha(11, "MC"),
  jogadorLinha(12, "PON"),
  jogadorLinha(13, "ATA"),
  jogadorLinha(14, "PON"),
];

const titulares433: Jogador[] = [
  elenco[0]!,
  elenco[6]!,
  elenco[2]!,
  elenco[3]!,
  elenco[7]!,
  elenco[8]!,
  elenco[9]!,
  elenco[10]!,
  elenco[11]!,
  elenco[12]!,
  elenco[13]!,
];

describe("escalacaoDeIds", () => {
  it("reconstrói titulares e reservas na ordem salva", () => {
    const escalacao = escalacaoDeIds(elenco, {
      clubeId: 9,
      formacao: "4-3-3",
      titulares: titulares433.map((j) => j.id),
      reservas: [2, 4],
    });

    expect(escalacao.clubeId).toBe(9);
    expect(escalacao.formacao).toBe("4-3-3");
    expect(escalacao.titulares.map((j) => j.id)).toEqual(titulares433.map((j) => j.id));
    expect(escalacao.reservas.map((j) => j.id)).toEqual([2, 4]);
  });

  it("lança erro se um id salvo não está no elenco", () => {
    const ids = titulares433.map((j) => j.id);
    expect(() =>
      escalacaoDeIds(elenco, {
        clubeId: 9,
        formacao: "4-3-3",
        titulares: [...ids.slice(0, 10), 999],
        reservas: [],
      }),
    ).toThrow();
  });
});

describe("validarEscalacao", () => {
  it("aceita uma escalação válida", () => {
    expect(() =>
      validarEscalacao(elenco, "4-3-3", titulares433, [elenco[1]!, elenco[4]!]),
    ).not.toThrow();
  });

  it("recusa menos de 11 titulares, repetido e jogador fora do elenco", () => {
    expect(() => validarEscalacao(elenco, "4-3-3", titulares433.slice(0, 10))).toThrow();
    expect(() =>
      validarEscalacao(elenco, "4-3-3", [titulares433[0]!, ...titulares433.slice(0, 10)]),
    ).toThrow();
    expect(() => validarEscalacao(elenco, "4-3-3", titulares433, [elenco[0]!])).toThrow();
  });

  it("recusa jogador de linha no gol e goleiro na linha", () => {
    const comLinhaNoGol = [elenco[2]!, ...titulares433.slice(1)];
    expect(() => validarEscalacao(elenco, "4-3-3", comLinhaNoGol)).toThrow();

    const comGoleiroNaLinha = [...titulares433.slice(0, 10), elenco[1]!];
    expect(() => validarEscalacao(elenco, "4-3-3", comGoleiroNaLinha)).toThrow();
  });
});
