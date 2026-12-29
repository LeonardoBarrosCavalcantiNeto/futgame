import { describe, expect, it } from "vitest";
import type { Jogador } from "../core/modelos/jogador";
import { sugerirEscalacao } from "./assistente-escalacao";

function jogador(
  id: number,
  nome: string,
  posicao: Jogador["posicao"],
  ovrAtributos: number,
): Jogador {
  return {
    id,
    nome,
    dataNascimento: "2000-01-01",
    nacionalidade: "Brasil",
    posicao,
    pe: "D",
    potencial: 90,
    atributos:
      posicao === "GOL"
        ? {
            elasticidade: ovrAtributos,
            manejo: ovrAtributos,
            chute: 50,
            reflexos: ovrAtributos,
            velocidade: 50,
            posicionamento: ovrAtributos,
          }
        : {
            ritmo: ovrAtributos,
            finalizacao: ovrAtributos,
            passe: ovrAtributos,
            drible: ovrAtributos,
            defesa: 40,
            fisico: ovrAtributos,
          },
  } as Jogador;
}

/** 4-3-3 precisa de 11: 1 GOL, 4 ZAG/LD/LE/ZAG, 3 MC, 3 ATA/PON. */
const ELENCO = [
  jogador(1, "Goleiro Titular", "GOL", 80),
  jogador(2, "Goleiro Reserva", "GOL", 70),
  jogador(3, "Zagueiro A", "ZAG", 82),
  jogador(4, "Zagueiro B", "ZAG", 75),
  jogador(5, "Lateral D", "LD", 74),
  jogador(6, "Lateral E", "LE", 74),
  jogador(7, "Volante", "VOL", 78),
  jogador(8, "Meia", "MC", 80),
  jogador(9, "Meia B", "MC", 76),
  jogador(10, "Ponta", "PON", 81),
  jogador(11, "Atacante", "ATA", 84),
  jogador(12, "Atacante B", "ATA", 79),
  jogador(13, "Ponta B", "PON", 70),
  jogador(14, "Zagueiro C", "ZAG", 68),
];

const FADIGA_ZERADA = new Map<number, number>();

describe("assistente de escalação (9.16)", () => {
  it("sugere os melhores por OVR quando todos estão descansados e disponíveis", () => {
    const { escalacao, criterios } = sugerirEscalacao(ELENCO, FADIGA_ZERADA, new Set(), "4-3-3", 1);
    // 4-3-3: GOL, LD, ZAG, ZAG, LE, VOL, MC, MC, PON, ATA, PON.
    // Posição exata vence OVR na 2ª vaga de PON: Ponta B (70) entra antes do
    // Atacante B (79), que fica no banco — mesmo critério do montarEscalacao.
    expect(escalacao.titulares.map((j) => j.id)).toEqual([1, 5, 3, 4, 6, 7, 8, 9, 10, 11, 13]);
    expect(criterios[0]).toBe("Melhores por OVR, com fadiga descontada (até −12%).");
  });

  it("indisponível (suspenso/lesionado) fica fora e explica", () => {
    const { escalacao, criterios } = sugerirEscalacao(
      ELENCO,
      FADIGA_ZERADA,
      new Set([1]),
      "4-3-3",
      1,
    );
    expect(escalacao.titulares.some((j) => j.id === 1)).toBe(false);
    expect(escalacao.titulares[0]?.id).toBe(2);
    expect(criterios[0]).toContain("1 fora por suspensão/lesão: Goleiro Titular.");
  });

  it("fadiga alta supera OVR: 78 descansado entra no lugar do 80 exausto", () => {
    const fadiga = new Map<number, number>([[8, 100]]); // Meia (OVR 80) exausto
    const { escalacao, criterios } = sugerirEscalacao(ELENCO, fadiga, new Set(), "4-3-3", 1);
    const meioCampo = escalacao.titulares.filter((j) => ["VOL", "MC"].includes(j.posicao));
    expect(meioCampo.some((j) => j.id === 9)).toBe(true);
    expect(meioCampo.some((j) => j.id === 8)).toBe(true); // ainda entra (adaptado)
    expect(criterios.some((c) => /fadiga alta/.test(c))).toBe(true);
  });

  it("explica vagas adaptadas quando falta jogador da posição", () => {
    const semLaterais = ELENCO.filter((j) => !["LD", "LE"].includes(j.posicao));
    const { escalacao, criterios } = sugerirEscalacao(
      semLaterais,
      FADIGA_ZERADA,
      new Set(),
      "4-3-3",
      1,
    );
    expect(escalacao.titulares).toHaveLength(11);
    expect(criterios.some((c) => /2 vaga\(s\) adaptada\(s\)/.test(c))).toBe(true);
  });
});
