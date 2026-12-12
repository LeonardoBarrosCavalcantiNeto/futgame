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

  it("com o goleiro expulso e escolha explícita, esse jogador assume o gol (time com 10)", () => {
    const emCampo = jogadoresEmCampo(
      escalar(() => 70, 2, 100),
      new Set([ID_GOLEIRO]),
      {
        jogadorId: 109,
      },
    );
    expect(emCampo).toHaveLength(10);
    expect(ids(emCampo)).not.toContain(ID_GOLEIRO);

    const noGol = emCampo.filter((item) => item.vaga.posicao === "GOL");
    expect(noGol).toHaveLength(1);
    expect(noGol[0]?.jogador.id).toBe(109);
  });

  it("sem escolha e sem reserva, um jogador de linha assume o gol (fallback jogável)", () => {
    const emCampo = jogadoresEmCampo(
      escalar(() => 70, 2, 100),
      new Set([ID_GOLEIRO]),
    );
    expect(emCampo).toHaveLength(10);
    const noGol = emCampo.find((item) => item.vaga.posicao === "GOL");
    expect(noGol).toBeDefined();
    expect(noGol?.jogador.id).not.toBe(ID_GOLEIRO);
  });

  it("com o reserva escolhido, ele entra no gol e o sacrificado sai (10 em campo)", () => {
    const base = escalar(() => 70, 2, 100);
    const escalacao = {
      ...base,
      reservas: [criarJogador(200, "GOL", 75)],
    };
    const emCampo = jogadoresEmCampo(escalacao, new Set([ID_GOLEIRO]), {
      jogadorId: 200,
      sacrificouId: 110,
    });
    // 11 titulares − expulso − sacrificado + reserva no gol = 10.
    expect(emCampo).toHaveLength(10);
    expect(ids(emCampo)).not.toContain(110);
    const noGol = emCampo.find((item) => item.vaga.posicao === "GOL");
    expect(noGol?.jogador.id).toBe(200);
  });
});
