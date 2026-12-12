import { describe, expect, it } from "vitest";
import { estaLesionado, FAIXAS_DE_LESAO, lesionadosAtuais, sortearGravidade } from "./lesionados";
import { Aleatorio } from "./aleatorio";

describe("lesionadosAtuais", () => {
  it("lesão moderada (14 dias) fica fora e depois volta", () => {
    const lesoes = [
      { jogadorId: 10, clubeId: 1, data: "2027-04-04", gravidade: "moderada" as const, dias: 14 },
    ];

    const durante = lesionadosAtuais(lesoes, "2027-04-10");
    expect(durante).toHaveLength(1);
    expect(durante[0]?.jogadorId).toBe(10);
    expect(durante[0]?.gravidade).toBe("moderada");
    expect(durante[0]?.voltaEm).toBe("2027-04-18");
    expect(estaLesionado(lesoes, "2027-04-10", 10)).toBe(true);

    const depois = lesionadosAtuais(lesoes, "2027-04-18");
    expect(depois).toEqual([]);
    expect(estaLesionado(lesoes, "2027-04-18", 10)).toBe(false);
  });

  it("grave volta muito depois; leve volta rápido", () => {
    const grave = [
      { jogadorId: 11, clubeId: 1, data: "2027-04-04", gravidade: "grave" as const, dias: 45 },
    ];
    const leve = [
      { jogadorId: 12, clubeId: 1, data: "2027-04-04", gravidade: "leve" as const, dias: 5 },
    ];

    expect(lesionadosAtuais(grave, "2027-05-01")).toHaveLength(1);
    expect(lesionadosAtuais(leve, "2027-05-01")).toEqual([]);
  });

  it("vale a última lesão do jogador", () => {
    const lesoes = [
      { jogadorId: 10, clubeId: 1, data: "2027-01-01", gravidade: "leve" as const, dias: 5 },
      { jogadorId: 10, clubeId: 1, data: "2027-05-01", gravidade: "moderada" as const, dias: 14 },
    ];

    expect(lesionadosAtuais(lesoes, "2027-05-10")[0]?.voltaEm).toBe("2027-05-15");
  });

  it("sortearGravidade respeita as faixas", () => {
    const aleatorio = new Aleatorio(42);
    for (let i = 0; i < 200; i++) {
      const { gravidade, dias } = sortearGravidade(aleatorio);
      const faixa = FAIXAS_DE_LESAO[gravidade];
      expect(dias).toBeGreaterThanOrEqual(faixa.min);
      expect(dias).toBeLessThanOrEqual(faixa.max);
    }
  });
});
