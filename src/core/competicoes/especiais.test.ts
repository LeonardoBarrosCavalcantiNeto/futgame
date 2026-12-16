import { describe, expect, it } from "vitest";
import { Aleatorio } from "../aleatorio";
import { montarPrimeiraFase } from "./eliminatorias";
import {
  desafiarNaEscada,
  resolverConfrontoComVantagem,
  resolverSerie,
  vencedorDoDesafio,
  vitoriasNecessariasNaSerie,
} from "./especiais";
import type { ResultadoDeJogo } from "../copa/mata-mata";

function jogo(
  mandanteId: number,
  visitanteId: number,
  golsMandante: number,
  golsVisitante: number,
): ResultadoDeJogo {
  return { mandanteId, visitanteId, golsMandante, golsVisitante };
}

describe("sistemas especiais", () => {
  it("série melhor de 5: primeiro a 3 vitórias, empate não conta", () => {
    expect(vitoriasNecessariasNaSerie(5)).toBe(3);
    expect(vitoriasNecessariasNaSerie(1)).toBe(1);
    expect(() => vitoriasNecessariasNaSerie(4)).toThrow(/ímpar/);

    const jogos = [jogo(1, 2, 2, 0), jogo(2, 1, 1, 1), jogo(2, 1, 0, 1)];
    expect(resolverSerie(jogos, 3)).toBeNull();
    expect(resolverSerie([...jogos, jogo(1, 2, 3, 1)], 3)).toBe(1);
    expect(resolverSerie([], 3)).toBeNull();
  });

  it("escada: desafiante que vence troca de posição; alcance é respeitado", () => {
    const escada = [10, 20, 30, 40];
    expect(desafiarNaEscada(escada, 40, 30, 40)).toEqual([10, 20, 40, 30]);
    expect(desafiarNaEscada(escada, 40, 30, 30)).toEqual(escada);
    expect(() => desafiarNaEscada(escada, 40, 10, 40, 2)).toThrow(/alcance máximo/);
    expect(() => desafiarNaEscada(escada, 10, 30, 10)).toThrow(/acima/);
    expect(() => desafiarNaEscada(escada, 40, 30, 99)).toThrow(/um dos dois/);
  });

  it("desafio ao campeão decide pelo confronto", () => {
    const vencedor = vencedorDoDesafio(1, 2, [jogo(1, 2, 0, 2)], 90, 50, new Aleatorio(1));
    expect(vencedor).toBe(2);
  });

  it("vantagem de avanço em empate elimina os pênaltis a favor de quem tem a vantagem", () => {
    const { fase } = montarPrimeiraFase([1, 2], "ida-volta");
    const confronto = fase.confrontos[0]!;
    const empatados = [jogo(1, 2, 1, 0), jogo(2, 1, 1, 0)];

    const comVantagem = resolverConfrontoComVantagem(
      confronto,
      empatados,
      { tipo: "avanco-em-empate", clubeId: 2 },
      50,
      50,
      new Aleatorio(7),
    );
    expect(comVantagem).toBe(2);

    // Sem vantagem para nenhum dos dois, vale a decisão comum (pode ser qualquer um, mas é um deles).
    const semVantagem = resolverConfrontoComVantagem(
      confronto,
      empatados,
      { tipo: "avanco-em-empate", clubeId: 99 },
      50,
      50,
      new Aleatorio(7),
    );
    expect([1, 2]).toContain(semVantagem);
  });
});
