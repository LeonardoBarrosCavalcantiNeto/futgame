import { describe, expect, it } from "vitest";
import type { Jogador } from "../../core/modelos/jogador";
import type { Escalacao } from "../../engine/tipos-partida";
import { escalacaoNaFormacao, trocarTitularComReserva } from "./trocar-jogadores";

function jogadorLinha(id: number, posicao: Jogador["posicao"]): Jogador {
  const base = {
    id,
    nome: `J${id}`,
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
  jogadorLinha(11, "MEI"),
  jogadorLinha(12, "PON"),
  jogadorLinha(13, "ATA"),
  jogadorLinha(14, "PON"),
  jogadorLinha(15, "ATA"),
  jogadorLinha(16, "MC"),
];

function escalacao433(): Escalacao {
  return {
    clubeId: 9,
    formacao: "4-3-3",
    titulares: [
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
    ],
    reservas: [elenco[1]!, elenco[4]!, elenco[14]!, elenco[15]!],
  };
}

describe("trocarTitularComReserva", () => {
  it("troca titular e reserva de lugar", () => {
    const apos = trocarTitularComReserva(escalacao433(), 10, 2);
    expect(apos.titulares[10]?.id).toBe(15);
    expect(apos.reservas[2]?.id).toBe(14);
    expect(apos.titulares).toHaveLength(11);
  });

  it("recusa índices inválidos", () => {
    expect(() => trocarTitularComReserva(escalacao433(), 99, 0)).toThrow();
    expect(() => trocarTitularComReserva(escalacao433(), 0, 99)).toThrow();
  });
});

describe("escalacaoNaFormacao", () => {
  it("4-3-3 -> 4-2-3-1 mantém o goleiro e preenche as vagas", () => {
    const nova = escalacaoNaFormacao(elenco, escalacao433(), "4-2-3-1");

    expect(nova.formacao).toBe("4-2-3-1");
    expect(nova.titulares).toHaveLength(11);
    expect(nova.titulares[0]?.posicao).toBe("GOL");
    expect(nova.titulares[0]?.id).toBe(1);
    expect(nova.reservas).toHaveLength(elenco.length - 11);
    expect(nova.reservas.some((j) => j.id === 2)).toBe(true);
  });

  it("as vagas seguem a nova formação (goleiro só goleiro)", () => {
    const nova = escalacaoNaFormacao(elenco, escalacao433(), "3-5-2");
    expect(nova.titulares[0]?.posicao).toBe("GOL");
    expect(nova.titulares.filter((j) => j.posicao === "GOL")).toHaveLength(1);
  });
});
