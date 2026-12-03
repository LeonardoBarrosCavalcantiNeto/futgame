import { describe, expect, it } from "vitest";
import { Aleatorio } from "../core/aleatorio";
import { escalar } from "./auxiliares-teste";
import { resolverFinalizacao } from "./finalizacao";
import { calcularForca } from "./forca-time";
import { sortearPortador, type ContextoTick, type EstadoBola } from "./tick";

/** FORA: 4-3-3, ids 100 a 110 (100 goleiro, 101 a 104 defesa, 105 a 107 meio, 108 a 110 ataque). */
const fora = escalar(() => 70, 2, 100);

function criarContexto(expulsos: Set<number>): ContextoTick {
  const casa = escalar(() => 70, 1, 0);
  return {
    escalacoes: { CASA: casa, FORA: fora },
    forcas: { CASA: calcularForca(casa), FORA: calcularForca(fora) },
    aleatorio: new Aleatorio(7),
    expulsos,
  };
}

describe("sortearPortador com expulsos", () => {
  it("nunca devolve um expulso", () => {
    const aleatorio = new Aleatorio(1);
    const expulsos = new Set([108, 109]);
    for (let i = 0; i < 200; i++) {
      expect(sortearPortador(fora, "ATAQUE", aleatorio, expulsos).id).toBe(110);
    }
  });

  it("com o setor vazio, escolhe um jogador de linha em campo, nunca o goleiro", () => {
    const aleatorio = new Aleatorio(2);
    const expulsos = new Set([108, 109, 110]);
    for (let i = 0; i < 200; i++) {
      const id = sortearPortador(fora, "ATAQUE", aleatorio, expulsos).id;
      expect(id).toBeGreaterThanOrEqual(101);
      expect(id).toBeLessThanOrEqual(107);
    }
  });
});

describe("resolverFinalizacao com o goleiro expulso", () => {
  it("segue funcionando com o jogador de linha no gol", () => {
    const contexto = criarContexto(new Set([100]));
    const estado: EstadoBola = { posse: "CASA", zona: "ATAQUE", jogadorComBolaId: 5 };
    for (let i = 0; i < 200; i++) {
      const chute = resolverFinalizacao(estado, contexto);
      expect(["GOL", "DEFESA", "ESCANTEIO", "PARA_FORA"]).toContain(chute.resultado);
    }
  });
});
