import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { calcularForca } from "./forca-time";
import { simularPartida } from "./partida";

/** Times iguais (OVR 70): só a penalidade por ausente pode enfraquecer quem fica com 10. */
function jogar(seed: number) {
  return simularPartida(
    escalar(() => 70, 1, 0),
    escalar(() => 70, 2, 100),
    seed,
  );
}

describe("força do time reduzido", () => {
  it("perde força mesmo quando o expulso tinha o OVR da média do setor", () => {
    const escalacao = escalar(() => 70, 2, 100);
    const antes = calcularForca(escalacao);
    const depois = calcularForca(escalacao, new Set([105]));
    expect(depois.meio).toBeLessThan(antes.meio);
    expect(depois.defesa).toBe(antes.defesa);
  });

  it("depois de uma expulsão, o time reduzido fica com menos da bola que o rival", () => {
    let somaDasPosses = 0;
    let amostras = 0;

    for (let seed = 1; seed <= 3000; seed++) {
      const resultado = jogar(seed);
      for (const vermelho of resultado.eventos.filter((e) => e.tipo === "CARTAO_VERMELHO")) {
        const depois = resultado.ticks.filter((t) => t.tick > vermelho.tick);
        if (depois.length < 60) continue;
        somaDasPosses += depois.filter((t) => t.posse === vermelho.time).length / depois.length;
        amostras += 1;
      }
    }

    const media = somaDasPosses / amostras;
    console.log("Posse do time reduzido depois do vermelho:", { amostras, media });
    expect(amostras).toBeGreaterThan(100);
    expect(media).toBeLessThan(0.495);
  }, 120000);
});
