import { describe, expect, it } from "vitest";
import { gerarTurnoEReturno } from "../competicoes/round-robin";
import {
  anoDaTemporadaEm,
  criarCalendarioDaTemporada,
  dataDaRodada,
  eventosDoCalendario,
  janelaDeTransferenciasAberta,
  montarPartidasDaTemporada,
  proximoEvento,
} from "./calendario-temporada";
import { compararDatas, diaDaSemana, diasEntre } from "./datas";

const calendario = criarCalendarioDaTemporada(2027, 38);

describe("criarCalendarioDaTemporada", () => {
  it("marca 38 rodadas aos domingos, de 4/abr a 19/dez de 2027", () => {
    expect(calendario.datasDasRodadas).toHaveLength(38);
    expect(calendario.datasDasRodadas[0]).toBe("2027-04-04");
    expect(calendario.datasDasRodadas[37]).toBe("2027-12-19");
    expect(calendario.inicio).toBe("2027-01-01");
    expect(calendario.fim).toBe("2027-12-31");
  });

  it("espaça as rodadas de 7 em 7 dias, sempre em domingo, em qualquer ano", () => {
    for (let ano = 2020; ano <= 2040; ano++) {
      const { datasDasRodadas, fim } = criarCalendarioDaTemporada(ano, 38);
      expect(datasDasRodadas[0]?.startsWith(`${ano}-04-`)).toBe(true);
      datasDasRodadas.forEach((data, i) => {
        expect(diaDaSemana(data)).toBe(0);
        if (i > 0) expect(diasEntre(datasDasRodadas[i - 1] ?? data, data)).toBe(7);
      });
      expect(compararDatas(datasDasRodadas[37] ?? fim, fim)).toBeLessThan(0);
    }
  });

  it("recusa zero rodadas e rodadas demais para caber no ano", () => {
    expect(() => criarCalendarioDaTemporada(2027, 0)).toThrow();
    expect(() => criarCalendarioDaTemporada(2027, 60)).toThrow();
  });

  it("modelo europeia (9.48): 2º sábado de agosto, fim em 31/mai do ano seguinte", () => {
    const europeu = criarCalendarioDaTemporada(2027, 42, { modelo: "europeia" });
    expect(europeu.inicio).toBe("2027-08-01");
    expect(europeu.fim).toBe("2028-05-31");
    expect(europeu.datasDasRodadas[0]).toBe("2027-08-14");
    expect(diaDaSemana(europeu.datasDasRodadas[0] ?? "")).toBe(6);
    expect(europeu.datasDasRodadas[41]?.startsWith("2028-05")).toBe(true);
    expect(europeu.janelas).toEqual([
      { inicio: "2027-07-01", fim: "2027-08-31" },
      { inicio: "2028-01-01", fim: "2028-03-31" },
    ]);
    // 42 rodadas não cabem no ano-civil (limite 39), mas cabem na europeia.
    expect(() => criarCalendarioDaTemporada(2027, 42)).toThrow();
    // 46 rodadas semanais não cabem nem na europeia (9.60)...
    expect(() => criarCalendarioDaTemporada(2027, 46, { modelo: "europeia" })).toThrow();
    expect(anoDaTemporadaEm("2027-08-01", "europeia")).toBe(2027);
    expect(anoDaTemporadaEm("2028-02-15", "europeia")).toBe(2027);
    expect(anoDaTemporadaEm("2028-02-15", "ano-civil")).toBe(2028);
    expect(anoDaTemporadaEm("2028-02-15")).toBe(2028);
  });

  it("rodadas no meio de semana: 46 cabem com 4 quartas inseridas (9.60)", () => {
    const densa = criarCalendarioDaTemporada(2027, 46, {
      modelo: "europeia",
      rodadasNoMeioDaSemana: 4,
    });
    expect(densa.datasDasRodadas).toHaveLength(46);
    expect(compararDatas(densa.datasDasRodadas[45]!, densa.fim)).toBeLessThan(0);
    for (let i = 1; i < densa.datasDasRodadas.length; i++) {
      expect(
        compararDatas(densa.datasDasRodadas[i]!, densa.datasDasRodadas[i - 1]!),
      ).toBeGreaterThan(0);
    }
    const quartas = densa.datasDasRodadas.filter((d) => diaDaSemana(d) === 3);
    expect(quartas).toHaveLength(4);
    expect(densa.datasDasRodadas.filter((d) => diaDaSemana(d) === 6)).toHaveLength(42);
    expect(() =>
      criarCalendarioDaTemporada(2027, 46, { modelo: "europeia", rodadasNoMeioDaSemana: 46 }),
    ).toThrow();
    expect(() =>
      criarCalendarioDaTemporada(2027, 46, { modelo: "europeia", rodadasNoMeioDaSemana: -1 }),
    ).toThrow();
  });
});

describe("janelaDeTransferenciasAberta", () => {
  it("fica aberta de 1/jan a 31/mar e de 1/jul a 31/ago", () => {
    const abertas = ["2027-01-01", "2027-02-15", "2027-03-31", "2027-07-01", "2027-08-31"];
    const fechadas = ["2027-04-01", "2027-06-30", "2027-09-01", "2027-12-31"];
    for (const data of abertas) expect(janelaDeTransferenciasAberta(calendario, data)).toBe(true);
    for (const data of fechadas) expect(janelaDeTransferenciasAberta(calendario, data)).toBe(false);
  });
});

describe("eventosDoCalendario", () => {
  const eventos = eventosDoCalendario(calendario);

  it("lista as 38 rodadas em ordem, as duas janelas e o fim da temporada", () => {
    const rodadas = eventos.filter((e) => e.tipo === "RODADA");
    expect(rodadas.map((e) => e.rodada)).toEqual(Array.from({ length: 38 }, (_, i) => i + 1));
    expect(eventos.filter((e) => e.tipo === "JANELA_ABRE")).toHaveLength(2);
    expect(eventos.filter((e) => e.tipo === "JANELA_FECHA")).toHaveLength(2);
    expect(eventos[0]).toEqual({ data: "2027-01-01", tipo: "JANELA_ABRE" });
    expect(eventos[eventos.length - 1]).toEqual({ data: "2027-12-31", tipo: "FIM_TEMPORADA" });
  });

  it("vem em ordem de data", () => {
    for (let i = 1; i < eventos.length; i++) {
      const anterior = eventos[i - 1]?.data ?? "";
      const atual = eventos[i]?.data ?? "";
      expect(compararDatas(anterior, atual)).toBeLessThanOrEqual(0);
    }
  });
});

describe("proximoEvento", () => {
  it("devolve o primeiro evento depois da data", () => {
    expect(proximoEvento(calendario, "2027-01-01")).toEqual({
      data: "2027-03-31",
      tipo: "JANELA_FECHA",
    });
    expect(proximoEvento(calendario, "2027-03-31")).toEqual({
      data: "2027-04-04",
      tipo: "RODADA",
      rodada: 1,
    });
    expect(proximoEvento(calendario, "2027-04-04")).toEqual({
      data: "2027-04-11",
      tipo: "RODADA",
      rodada: 2,
    });
  });

  it("para na abertura da janela de julho e depois segue nas rodadas", () => {
    expect(proximoEvento(calendario, "2027-06-30")).toEqual({
      data: "2027-07-01",
      tipo: "JANELA_ABRE",
    });
    expect(proximoEvento(calendario, "2027-07-01")).toEqual({
      data: "2027-07-04",
      tipo: "RODADA",
      rodada: 14,
    });
  });

  it("termina no fim da temporada e depois dele não há mais nada", () => {
    expect(proximoEvento(calendario, "2027-12-19")).toEqual({
      data: "2027-12-31",
      tipo: "FIM_TEMPORADA",
    });
    expect(proximoEvento(calendario, "2027-12-31")).toBeNull();
  });
});

describe("dataDaRodada", () => {
  it("devolve a data de cada rodada e recusa rodadas que não existem", () => {
    expect(dataDaRodada(calendario, 1)).toBe("2027-04-04");
    expect(dataDaRodada(calendario, 38)).toBe("2027-12-19");
    expect(() => dataDaRodada(calendario, 0)).toThrow();
    expect(() => dataDaRodada(calendario, 39)).toThrow();
  });
});

describe("montarPartidasDaTemporada", () => {
  it("agenda as 380 partidas de 20 clubes nas datas das rodadas", () => {
    const clubes = Array.from({ length: 20 }, (_, i) => i + 1);
    const partidas = montarPartidasDaTemporada(gerarTurnoEReturno(clubes), calendario);

    expect(partidas).toHaveLength(380);
    for (let rodada = 1; rodada <= 38; rodada++) {
      const daRodada = partidas.filter((p) => p.rodada === rodada);
      expect(daRodada).toHaveLength(10);
      for (const partida of daRodada) {
        expect(partida.data).toBe(dataDaRodada(calendario, rodada));
      }
    }
  });

  it("recusa tabela e calendário com quantidades de rodadas diferentes", () => {
    const rodadas = gerarTurnoEReturno([1, 2, 3, 4]);
    expect(() => montarPartidasDaTemporada(rodadas, calendario)).toThrow();
    expect(montarPartidasDaTemporada(rodadas, criarCalendarioDaTemporada(2027, 6))).toHaveLength(
      12,
    );
  });
});
