import { describe, expect, it } from "vitest";
import { criarJogador } from "./auxiliares-teste";
import {
  ajustarTaticaNoIntervalo,
  escolherFormacaoDaCPU,
  escolherMentalidadeDaCPU,
  escalacaoDaCPU,
} from "./ia-tatica";

function elencoPorPosicao(
  contagens: Record<string, number>,
  valorPorPosicao: (posicao: string) => number = () => 70,
): ReturnType<typeof criarJogador>[] {
  const elenco: ReturnType<typeof criarJogador>[] = [];
  let id = 1;
  for (const [posicao, quantidade] of Object.entries(contagens)) {
    for (let i = 0; i < quantidade; i++) {
      elenco.push(criarJogador(id++, posicao as never, valorPorPosicao(posicao)));
    }
  }
  return elenco;
}

describe("IA tática da CPU", () => {
  it("escolhe a formação que aproveita os melhores jogadores do elenco", () => {
    // Meias/volantes bons de sobra, laterais e pontas fracos: 4-2-3-1/3-5-2 somam mais (ou empatam no topo).
    const elenco = elencoPorPosicao(
      { GOL: 2, ZAG: 3, LD: 1, LE: 1, VOL: 3, MC: 4, MEI: 2, PON: 1, ATA: 2 },
      (posicao) => (posicao === "VOL" || posicao === "MC" || posicao === "MEI" ? 90 : 50),
    );
    const formacao = escolherFormacaoDaCPU(elenco, 1);
    // Com OVR igual dentro do grupo bom, 4-3-3 e 4-2-3-1 empatam no topo:
    // o que importa é nunca escolher um esquema pior para este elenco.
    expect(["4-3-3", "4-2-3-1"]).toContain(formacao);
    expect(formacao).not.toBe("4-4-2");
  });

  it("mentalidade pela força relativa", () => {
    expect(escolherMentalidadeDaCPU(80, 60)).toBe("ofensiva");
    expect(escolherMentalidadeDaCPU(60, 80)).toBe("defensiva");
    expect(escolherMentalidadeDaCPU(70, 71)).toBe("equilibrada");
  });

  it("intervalo: perdendo por 2 vai para cima; ganhando por 2 fecha", () => {
    expect(
      ajustarTaticaNoIntervalo({ mentalidade: "equilibrada", linhas: "normais" }, 0, 2),
    ).toEqual({ mentalidade: "ofensiva", linhas: "adiantadas" });
    expect(
      ajustarTaticaNoIntervalo({ mentalidade: "ofensiva", linhas: "adiantadas" }, 2, 0),
    ).toEqual({ mentalidade: "defensiva", linhas: "recuadas" });
    expect(
      ajustarTaticaNoIntervalo({ mentalidade: "defensiva", linhas: "recuadas" }, 1, 1),
    ).toEqual({ mentalidade: "defensiva", linhas: "recuadas" });
  });

  it("escalacaoDaCPU devolve time fechado e tática", () => {
    const elenco = elencoPorPosicao(
      { GOL: 2, ZAG: 4, LD: 2, LE: 2, VOL: 2, MC: 3, PON: 2, ATA: 2 },
      () => 75,
    );
    const { escalacao, tatica } = escalacaoDaCPU(elenco, 9, 50);
    expect(escalacao.titulares).toHaveLength(11);
    expect(escalacao.clubeId).toBe(9);
    expect(tatica.mentalidade).toBe("ofensiva");
  });
});
