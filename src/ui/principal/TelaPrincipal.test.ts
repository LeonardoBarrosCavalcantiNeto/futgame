import { describe, expect, it } from "vitest";
import { descreverEvento, formatarData, rotuloDaTemporada } from "./formatacao";

describe("rotuloDaTemporada", () => {
  it("europeia vira AAAA-AA; civil/ausente, o ano seco (9.50)", () => {
    expect(rotuloDaTemporada(2027, "europeia")).toBe("2027-28");
    expect(rotuloDaTemporada(2027, "ano-civil")).toBe("2027");
    expect(rotuloDaTemporada(2027)).toBe("2027");
    expect(rotuloDaTemporada(2099, "europeia")).toBe("2099-00");
  });
});

describe("formatarData", () => {
  it("converte AAAA-MM-DD para DD/MM/AAAA", () => {
    expect(formatarData("2027-04-04")).toBe("04/04/2027");
    expect(formatarData("2027-12-31")).toBe("31/12/2027");
  });

  it("devolve a entrada como está se não for uma data", () => {
    expect(formatarData("2027")).toBe("2027");
  });
});

describe("descreverEvento", () => {
  it("descreve cada tipo de evento do calendário", () => {
    expect(descreverEvento({ data: "2027-01-01", tipo: "JANELA_ABRE" })).toBe(
      "A janela de transferências abre",
    );
    expect(descreverEvento({ data: "2027-03-31", tipo: "JANELA_FECHA" })).toBe(
      "A janela de transferências fecha",
    );
    expect(descreverEvento({ data: "2027-04-04", tipo: "RODADA", rodada: 1 })).toBe("Rodada 1");
    expect(descreverEvento({ data: "2027-12-31", tipo: "FIM_TEMPORADA" })).toBe("Fim da temporada");
  });
});
