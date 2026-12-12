import { describe, expect, it } from "vitest";
import { escalar } from "./auxiliares-teste";
import { eventosParaGravar, resultadoParaGravar } from "./eventos-para-gravar";
import { simularPartida } from "./partida";

const MANDANTE = 7;
const VISITANTE = 9;

function jogar(seed: number) {
  return simularPartida(
    escalar(() => 70, 1, 0),
    escalar(() => 70, 2, 100),
    seed,
  );
}

describe("eventosParaGravar", () => {
  it("guarda só gols, cartões, substituições e lesões, na mesma quantidade dos eventos da partida", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { eventos } = jogar(seed);
      const esperados = eventos.filter(
        (e) =>
          e.tipo === "GOL" ||
          e.tipo === "CARTAO_AMARELO" ||
          e.tipo === "CARTAO_VERMELHO" ||
          e.tipo === "SUBSTITUICAO" ||
          e.tipo === "LESAO",
      );
      const gravados = eventosParaGravar(eventos, MANDANTE, VISITANTE);
      expect(gravados).toHaveLength(esperados.length);
      for (const gravado of gravados) {
        expect(["GOL", "CARTAO_AMARELO", "CARTAO_VERMELHO", "SUBSTITUICAO", "LESAO"]).toContain(
          gravado.tipo,
        );
      }
    }
  });

  it("troca CASA por mandante e FORA por visitante, e os gols fecham com o placar", () => {
    let comGol = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const resultado = jogar(seed);
      const gravados = eventosParaGravar(resultado.eventos, MANDANTE, VISITANTE);

      const golsMandante = gravados.filter((e) => e.tipo === "GOL" && e.clubeId === MANDANTE);
      const golsVisitante = gravados.filter((e) => e.tipo === "GOL" && e.clubeId === VISITANTE);
      expect(golsMandante).toHaveLength(resultado.placar.casa);
      expect(golsVisitante).toHaveLength(resultado.placar.fora);
      if (resultado.placar.casa + resultado.placar.fora > 0) comGol += 1;

      for (const gravado of gravados) {
        // Os ids do time da casa são menores que 100 e os do visitante, a partir de 100.
        expect(gravado.clubeId === MANDANTE).toBe((gravado.jogadorId ?? -1) < 100);
      }
    }
    expect(comGol).toBeGreaterThan(0);
  });
});

describe("resultadoParaGravar", () => {
  it("leva o placar, a seed e os eventos gravados", () => {
    const resultado = jogar(5);
    const gravar = resultadoParaGravar(resultado, MANDANTE, VISITANTE, 5);
    expect(gravar.golsMandante).toBe(resultado.placar.casa);
    expect(gravar.golsVisitante).toBe(resultado.placar.fora);
    expect(gravar.seed).toBe(5);
    expect(gravar.eventos).toEqual(eventosParaGravar(resultado.eventos, MANDANTE, VISITANTE));
  });
});
