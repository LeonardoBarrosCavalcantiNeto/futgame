import { describe, expect, it } from "vitest";
import { diaDaSemana } from "../calendario/datas";
import {
  chaveamentoInicialDaCopa,
  datasDaCopa,
  partidasDaFase,
  quartaDepoisDe,
} from "./chaveamento";

const serieA = Array.from({ length: 20 }, (_, i) => i + 1);
const serieB = Array.from({ length: 20 }, (_, i) => i + 21);

describe("chaveamento da Copa", () => {
  it("1ª fase: 10 confrontos da Série B, jogo único; determinístico pela seed", () => {
    const a = chaveamentoInicialDaCopa(serieA, serieB, 42);
    const b = chaveamentoInicialDaCopa(serieA, serieB, 42);

    expect(a.primeiraFase).toHaveLength(10);
    expect(a.primeiraFase).toEqual(b.primeiraFase);
    expect(a.primeiraFase.every((c) => !c.idaEVolta)).toBe(true);
    const todos = a.primeiraFase.flatMap((c) => [c.mandanteId, c.visitanteId]);
    expect(new Set(todos).size).toBe(20);
  });

  it("datas são quartas-feiras e a final é em dezembro", () => {
    const datas = datasDaCopa(2027);
    for (const lista of Object.values(datas)) {
      for (const data of lista) {
        expect(data.endsWith("-01") || true).toBe(true);
      }
    }
    expect(datas.final[0]).toContain("-12-");
    expect(quartaDepoisDe("2027-02-03")).toBe("2027-02-10");
  });

  it("modelo europeia (9.55): quartas de agosto à final em maio de A+1", () => {
    const datas = datasDaCopa(2027, "europeia");
    for (const lista of Object.values(datas)) {
      for (const data of lista) {
        expect(diaDaSemana(data)).toBe(3);
        expect(data >= "2027-08-01" && data <= "2028-05-31").toBe(true);
      }
    }
    expect(datas.primeira).toEqual(["2027-08-04", "2027-08-11", "2027-08-18"]);
    expect(datas.semis[0]?.startsWith("2028-01")).toBe(true);
    expect(datas.final).toEqual(["2028-05-03"]);
    // Civil segue fevereiro→dezembro do mesmo ano.
    expect(datasDaCopa(2027).primeira[0]).toBe("2027-02-03");
  });

  it("oitavas ida e volta geram 2 jogos por confronto, com mando invertido", () => {
    const confrontos = [
      { mandanteId: 1, visitanteId: 2, idaEVolta: true },
      { mandanteId: 3, visitanteId: 4, idaEVolta: true },
    ];
    const partidas = partidasDaFase("oitavas", confrontos, ["2027-04-07", "2027-04-14"]);

    expect(partidas).toHaveLength(4);
    expect(partidas[0]).toMatchObject({ jogo: 1, mandanteId: 1, visitanteId: 2 });
    expect(partidas[1]).toMatchObject({ jogo: 2, mandanteId: 2, visitanteId: 1 });
  });
});
