import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { descreverEvento, nomesDosJogadores } from "./descrever-evento";
import type { EventoPartida, TipoEvento } from "./tipos-partida";

const casa = escalar(() => 70, 1, 0);
const fora = escalar(() => 70, 2, 100);
const nomes = nomesDosJogadores({ CASA: casa, FORA: fora });
const times = { CASA: "Time A", FORA: "Time B" };

function evento(tipo: TipoEvento, jogadorId: number | null, minuto = 31): EventoPartida {
  return { tick: minuto * 6, minuto, time: "FORA", tipo, jogadorId };
}

describe("nomesDosJogadores", () => {
  it("reúne os 22 jogadores das duas escalações", () => {
    expect(nomes.size).toBe(22);
    expect(nomes.get(0)).toBe("Jogador 0");
    expect(nomes.get(110)).toBe("Jogador 110");
  });
});

describe("descreverEvento", () => {
  it("usa o minuto corrido e o nome do jogador", () => {
    expect(descreverEvento(evento("GOL", 100), nomes, times)).toBe("32' Gol de Jogador 100");
    expect(descreverEvento(evento("CARTAO_AMARELO", 3, 0), nomes, times)).toBe(
      "1' Cartão amarelo para Jogador 3",
    );
    expect(descreverEvento(evento("CARTAO_VERMELHO", 3, 89), nomes, times)).toBe(
      "90' Cartão vermelho para Jogador 3",
    );
  });

  it("cita o time no escanteio, que não tem jogador", () => {
    expect(descreverEvento(evento("ESCANTEIO", null, 9), nomes, times)).toBe(
      "10' Escanteio para Time B",
    );
  });

  it("não quebra com jogador ausente ou desconhecido", () => {
    expect(descreverEvento(evento("FALTA", null), nomes, times)).toBe("32' Falta de um jogador");
    expect(descreverEvento(evento("FALTA", 999), nomes, times)).toBe("32' Falta de um jogador");
  });

  it("descreve todos os tipos de evento", () => {
    const tipos: TipoEvento[] = [
      "GOL",
      "DEFESA_GOLEIRO",
      "CHUTE_PARA_FORA",
      "ESCANTEIO",
      "FALTA",
      "CARTAO_AMARELO",
      "CARTAO_VERMELHO",
      "LESAO",
    ];
    for (const tipo of tipos) {
      expect(descreverEvento(evento(tipo, 100), nomes, times).length).toBeGreaterThan(5);
    }
  });
});
