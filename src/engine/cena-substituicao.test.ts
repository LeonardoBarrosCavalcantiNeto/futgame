import { describe, expect, it } from "vitest";
import type { Jogador, Posicao } from "../core/modelos/jogador";
import { criarJogador, escalar } from "./auxiliares-teste";
import { criarCena } from "./cena";
import { simularPartida } from "./partida";

function comReservas(escalacao: ReturnType<typeof escalar>): ReturnType<typeof escalar> {
  const posicoes: Posicao[] = ["PON", "ATA", "MC"];
  const reservas: Jogador[] = posicoes.map((posicao, i) =>
    criarJogador(200 + escalacao.clubeId * 100 + i, posicao, 85),
  );
  return { ...escalacao, reservas };
}

describe("cena com substituição no intervalo", () => {
  it("quem sai some no intervalo e quem entra aparece no 2º tempo", () => {
    const casa = comReservas(escalar(() => 70, 1, 1));
    const fora = comReservas(escalar(() => 70, 2, 12));
    const saiu = casa.titulares[10]!;
    const entrou = casa.reservas[0]!;

    const resultado = simularPartida(casa, fora, 7, {
      CASA: [{ saiuId: saiu.id, entrouId: entrou.id }],
    });
    const cena = criarCena(resultado, { CASA: casa, FORA: fora }, 7);

    const idsAntes = cena.quadroEm(cena.inicioDoTickMs(269)).jogadores.map((jogador) => jogador.id);
    const idsDepois = cena
      .quadroEm(cena.inicioDoTickMs(270))
      .jogadores.map((jogador) => jogador.id);
    const idsFim = cena.quadroEm(cena.duracaoMs).jogadores.map((jogador) => jogador.id);

    expect(idsAntes).toContain(saiu.id);
    expect(idsAntes).not.toContain(entrou.id);
    expect(idsDepois).not.toContain(saiu.id);
    expect(idsDepois).toContain(entrou.id);
    expect(idsFim).toContain(entrou.id);
    expect(idsFim).not.toContain(saiu.id);
  });

  it("sem substituição, a cena segue como antes (22 em campo)", () => {
    const casa = comReservas(escalar(() => 70, 1, 1));
    const fora = comReservas(escalar(() => 70, 2, 12));

    const resultado = simularPartida(casa, fora, 7);
    const cena = criarCena(resultado, { CASA: casa, FORA: fora }, 7);

    expect(cena.quadroEm(cena.inicioDoTickMs(100)).jogadores).toHaveLength(22);
  });
});
