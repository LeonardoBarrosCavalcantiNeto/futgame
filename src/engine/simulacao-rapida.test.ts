import { describe, expect, it } from "vitest";
import { gerarTurnoEReturno } from "../core/competicoes/round-robin";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { escalacoesDaCompeticao } from "./auxiliares-pack-teste";
import { simularPartida } from "./partida";
import {
  simularPartidaRapida,
  simularRodadaRapida,
  type JogoParaSimular,
} from "./simulacao-rapida";
import type { Escalacao } from "./tipos-partida";

const serieA = escalacoesDaCompeticao(gerarPackDesenvolvimento(1), "Série A");
const clubes = [...serieA.keys()];
const calendario = gerarTurnoEReturno(clubes);

function escalacaoDe(clubeId: number): Escalacao {
  const escalacao = serieA.get(clubeId);
  if (!escalacao) throw new Error(`O clube ${clubeId} não está na Série A.`);
  return escalacao;
}

function jogosDaRodada(indice: number): JogoParaSimular[] {
  return (calendario[indice] ?? []).map((confronto, k) => ({
    casa: escalacaoDe(confronto.casa),
    fora: escalacaoDe(confronto.fora),
    seed: indice * 1000 + k + 1,
  }));
}

describe("simulação rápida", () => {
  it("monta 20 escalações completas para a Série A", () => {
    expect(clubes).toHaveLength(20);
    for (const escalacao of serieA.values()) {
      expect(escalacao.titulares).toHaveLength(11);
    }
  });

  it("dá o mesmo placar, eventos e estatísticas da simulação completa", () => {
    const casa = escalacaoDe(1);
    const fora = escalacaoDe(2);
    for (let seed = 1; seed <= 20; seed++) {
      const completa = simularPartida(casa, fora, seed);
      const rapida = simularPartidaRapida(casa, fora, seed);
      expect(rapida.placar).toEqual(completa.placar);
      expect(rapida.eventos).toEqual(completa.eventos);
      expect(rapida.estatisticas).toEqual(completa.estatisticas);
    }
  });

  it("não guarda os ticks", () => {
    expect(simularPartidaRapida(escalacaoDe(1), escalacaoDe(2), 1)).not.toHaveProperty("ticks");
  });

  it("simula uma rodada inteira (10 jogos) em poucos segundos", () => {
    const jogos = jogosDaRodada(0);
    expect(jogos).toHaveLength(10);

    const inicio = performance.now();
    const resultados = simularRodadaRapida(jogos);
    const tempoMs = performance.now() - inicio;

    console.log("Rodada de 10 jogos:", { tempoMs: Math.round(tempoMs * 10) / 10 });
    expect(resultados).toHaveLength(10);
    expect(tempoMs).toBeLessThan(2000);
  });

  it("simula uma temporada inteira (380 jogos) com gols realistas", () => {
    const inicio = performance.now();
    let jogos = 0;
    let gols = 0;
    for (let r = 0; r < calendario.length; r++) {
      for (const resultado of simularRodadaRapida(jogosDaRodada(r))) {
        jogos += 1;
        gols += resultado.placar.casa + resultado.placar.fora;
      }
    }
    const tempoMs = performance.now() - inicio;
    const golsPorJogo = gols / jogos;

    console.log("Temporada de 380 jogos:", {
      tempoMs: Math.round(tempoMs),
      golsPorJogo: Math.round(golsPorJogo * 100) / 100,
    });
    expect(jogos).toBe(380);
    expect(golsPorJogo).toBeGreaterThan(1.8);
    expect(golsPorJogo).toBeLessThan(3.4);
    expect(tempoMs).toBeLessThan(15000);
  }, 30000);
});
