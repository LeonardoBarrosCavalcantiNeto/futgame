import { describe, expect, it } from "vitest";
import { criarJogador, escalar } from "./auxiliares-teste";
import type { Jogador } from "../core/modelos/jogador";
import { simularPartida } from "./partida";

function comReservas(escalacao: ReturnType<typeof escalar>): ReturnType<typeof escalar> {
  const reservas: Jogador[] = [
    criarJogador(200 + escalacao.clubeId * 100, "PON", 85),
    criarJogador(201 + escalacao.clubeId * 100, "ATA", 85),
    criarJogador(202 + escalacao.clubeId * 100, "MC", 85),
  ];
  return { ...escalacao, reservas };
}

describe("substituição na próxima parada", () => {
  it("com tick 0, a troca só entra num lance parado (falta/gol/escanteio/bola fora/intervalo)", () => {
    const casa = comReservas(escalar(() => 70, 1, 1));
    const fora = comReservas(escalar(() => 70, 2, 12));
    const saiu = casa.titulares[10]!;
    const entrou = casa.reservas[0]!;

    const resultado = simularPartida(casa, fora, 7, {
      CASA: [{ saiuId: saiu.id, entrouId: entrou.id }],
      tick: 0,
    });

    const evento = resultado.eventos.find((e) => e.tipo === "SUBSTITUICAO");
    expect(evento).toBeDefined();
    expect(evento!.jogadorId).toBe(entrou.id);

    const lance = resultado.ticks[evento!.tick]?.lance;
    const ehParada =
      lance?.tipo === "FALTA" ||
      (lance?.tipo === "CHUTE" && (lance.resultado === "GOL" || lance.resultado === "ESCANTEIO")) ||
      (lance?.tipo === "PERDA" && lance.causa === "BOLA_FORA") ||
      evento!.tick === 270;
    expect(ehParada).toBe(true);
  });
});
