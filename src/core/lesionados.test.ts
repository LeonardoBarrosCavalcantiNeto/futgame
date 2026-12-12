import { describe, expect, it } from "vitest";
import { DIAS_DE_LESAO, estaLesionado, lesionadosAtuais } from "./lesionados";

describe("lesionadosAtuais", () => {
  it("lesão fica fora por DIAS_DE_LESAO dias e depois volta", () => {
    const lesoes = [{ jogadorId: 10, clubeId: 1, data: "2027-04-04" }];

    const durante = lesionadosAtuais(lesoes, "2027-04-10");
    expect(durante).toHaveLength(1);
    expect(durante[0]?.jogadorId).toBe(10);
    expect(durante[0]?.voltaEm).toBe("2027-04-18");
    expect(estaLesionado(lesoes, "2027-04-10", 10)).toBe(true);

    const depois = lesionadosAtuais(lesoes, "2027-04-18");
    expect(depois).toEqual([]);
    expect(estaLesionado(lesoes, "2027-04-18", 10)).toBe(false);
    expect(DIAS_DE_LESAO).toBe(14);
  });

  it("vale a última lesão do jogador", () => {
    const lesoes = [
      { jogadorId: 10, clubeId: 1, data: "2027-01-01" },
      { jogadorId: 10, clubeId: 1, data: "2027-05-01" },
    ];

    expect(lesionadosAtuais(lesoes, "2027-05-10")[0]?.voltaEm).toBe("2027-05-15");
  });
});
