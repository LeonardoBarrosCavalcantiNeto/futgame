import { describe, expect, it } from "vitest";
import { criarJogador, escalar } from "./auxiliares-teste";
import { jogadoresEmCampo } from "./em-campo";

/** 4-3-3, ids 100 a 110: 100 goleiro, 101 a 104 defesa, 105 a 107 meio, 108 a 110 ataque. */
const ID_GOLEIRO = 100;

function ids(itens: { jogador: { id: number } }[]): number[] {
  return itens.map((item) => item.jogador.id);
}

describe("jogadoresEmCampo", () => {
  it("sem expulsos devolve os 11 titulares com as vagas da formação", () => {
    const emCampo = jogadoresEmCampo(
      escalar(() => 70, 2, 100),
      new Set(),
    );
    expect(emCampo).toHaveLength(11);
    expect(emCampo[0]?.vaga.posicao).toBe("GOL");
    expect(ids(emCampo)).toEqual([100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110]);
  });

  it("tira o expulso de linha e mantém as vagas dos outros", () => {
    const emCampo = jogadoresEmCampo(
      escalar(() => 70, 2, 100),
      new Set([105]),
    );
    expect(emCampo).toHaveLength(10);
    expect(ids(emCampo)).not.toContain(105);
    expect(emCampo.filter((item) => item.vaga.posicao === "GOL")).toHaveLength(1);
  });

  it("com o goleiro expulso, um atacante assume o gol e o time fica com 10", () => {
    const emCampo = jogadoresEmCampo(
      escalar(() => 70, 2, 100),
      new Set([ID_GOLEIRO]),
    );
    expect(emCampo).toHaveLength(10);
    expect(ids(emCampo)).not.toContain(ID_GOLEIRO);

    const noGol = emCampo.filter((item) => item.vaga.posicao === "GOL");
    expect(noGol).toHaveLength(1);
    expect([108, 109, 110]).toContain(noGol[0]?.jogador.id);
  });

  it("escolhe como goleiro o atacante de menor OVR", () => {
    const base = escalar(() => 70, 2, 100);
    const escalacao = {
      ...base,
      titulares: base.titulares.map((j) => (j.id === 109 ? criarJogador(109, "ATA", 50) : j)),
    };
    const emCampo = jogadoresEmCampo(escalacao, new Set([ID_GOLEIRO]));
    const noGol = emCampo.find((item) => item.vaga.posicao === "GOL");
    expect(noGol?.jogador.id).toBe(109);
  });

  it("sem atacantes sobrando, um jogador de linha assume o gol", () => {
    const emCampo = jogadoresEmCampo(
      escalar(() => 70, 2, 100),
      new Set([ID_GOLEIRO, 108, 109, 110]),
    );
    expect(emCampo).toHaveLength(7);
    const noGol = emCampo.find((item) => item.vaga.posicao === "GOL");
    expect(noGol?.jogador.id).toBe(101);
  });
});
