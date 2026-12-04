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
    expect(media).toBeLessThan(0.5);
  }, 120000);

  it("depois de uma expulsão, o time reduzido finaliza menos que o rival", () => {
    let chutesDoReduzido = 0;
    let chutesDoRival = 0;
    let golsDoReduzido = 0;
    let golsDoRival = 0;
    let amostras = 0;

    for (let seed = 1; seed <= 20000; seed++) {
      const resultado = jogar(seed);
      for (const vermelho of resultado.eventos.filter((e) => e.tipo === "CARTAO_VERMELHO")) {
        amostras += 1;

        for (const registro of resultado.ticks) {
          if (registro.tick <= vermelho.tick || registro.lance.tipo !== "CHUTE") continue;
          // CASA tem ids abaixo de 100 e FORA a partir de 100.
          const ladoDoChutador = registro.lance.chutadorId < 100 ? "CASA" : "FORA";
          if (ladoDoChutador === vermelho.time) chutesDoReduzido += 1;
          else chutesDoRival += 1;
        }

        for (const evento of resultado.eventos) {
          if (evento.tick <= vermelho.tick || evento.tipo !== "GOL") continue;
          if (evento.time === vermelho.time) golsDoReduzido += 1;
          else golsDoRival += 1;
        }
      }
    }

    const parteDosChutes = chutesDoReduzido / (chutesDoReduzido + chutesDoRival);
    console.log("Time reduzido depois do vermelho:", {
      amostras,
      parteDosChutes,
      golsDoReduzido,
      golsDoRival,
    });
    expect(parteDosChutes).toBeLessThan(0.5);
  }, 120000);
});
