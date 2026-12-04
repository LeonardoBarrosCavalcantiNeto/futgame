import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { criarCena } from "./cena";
import { simularPartida } from "./partida";

const casa = escalar(() => 70, 1, 0);
const fora = escalar(() => 70, 2, 100);
const escalacoes = { CASA: casa, FORA: fora };

describe("cena com expulsão", () => {
  it("tira o expulso do quadro ao fim do tick da falta e mantém os outros", () => {
    let verificadas = 0;

    for (let seed = 1; seed <= 60 && verificadas < 5; seed++) {
      const resultado = simularPartida(casa, fora, seed);
      const vermelhos = resultado.eventos.filter((e) => e.tipo === "CARTAO_VERMELHO");
      if (vermelhos.length === 0) continue;
      verificadas += 1;
      const cena = criarCena(resultado, escalacoes);

      for (const vermelho of vermelhos) {
        const saida = cena.inicioDoTickMs(vermelho.tick + 1);
        const antes = cena.quadroEm(saida - 1).jogadores.map((j) => j.id);
        const depois = cena.quadroEm(saida).jogadores.map((j) => j.id);
        expect(antes).toContain(vermelho.jogadorId);
        expect(depois).not.toContain(vermelho.jogadorId);
        expect(depois).toHaveLength(antes.length - 1);
      }
    }

    expect(verificadas).toBeGreaterThan(0);
  }, 60000);
});
