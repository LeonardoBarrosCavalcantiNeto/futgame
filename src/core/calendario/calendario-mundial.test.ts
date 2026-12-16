import { describe, expect, it } from "vitest";
import {
  conflitosDeData,
  criarCalendarioConfiguravel,
  gerarDatasDeRodada,
  mesclarEventos,
  primeiroDiaDaSemanaApos,
  proximoEventoMundial,
} from "./calendario-mundial";

describe("calendário configurável", () => {
  it("temporada europeia cruzando anos: sábados de agosto/2026 a maio/2027", () => {
    const datas = gerarDatasDeRodada(10, {
      inicio: "2026-08-01",
      fim: "2027-05-31",
      diaDaSemana: 6,
    });
    expect(datas).toHaveLength(10);
    expect(datas[0]).toBe("2026-08-01"); // 1º de agosto de 2026 é sábado
    expect(datas[9]!.slice(0, 4)).toBe("2026");
    const longa = gerarDatasDeRodada(38, {
      inicio: "2026-08-01",
      fim: "2027-05-31",
      diaDaSemana: 6,
    });
    expect(longa[37]!.slice(0, 4)).toBe("2027");
    expect(longa[37]! <= "2027-05-31").toBe(true);
  });

  it("desliza rodadas que caem em datas excluídas", () => {
    const datas = gerarDatasDeRodada(3, {
      inicio: "2027-04-04",
      fim: "2027-12-31",
      diaDaSemana: 0,
      datasExcluidas: ["2027-04-11"],
    });
    expect(datas).toEqual(["2027-04-04", "2027-04-18", "2027-04-25"]);
  });

  it("rejeita janela curta demais e configuração inválida", () => {
    expect(() =>
      gerarDatasDeRodada(30, { inicio: "2026-08-01", fim: "2026-09-30", diaDaSemana: 6 }),
    ).toThrow(/não cabem/);
    expect(() => gerarDatasDeRodada(2, { inicio: "2027-12-31", fim: "2027-01-01" })).toThrow(
      /antes do início/,
    );
    expect(() => primeiroDiaDaSemanaApos("2027-01-01", 7)).toThrow(/dia da semana/);
  });

  it("monta CalendarioTemporada para cruzar anos com o formato atual", () => {
    const calendario = criarCalendarioConfiguravel(5, {
      inicio: "2026-08-01",
      fim: "2027-05-31",
      diaDaSemana: 6,
      janelas: [{ inicio: "2026-08-01", fim: "2026-09-30" }],
    });
    expect(calendario.ano).toBe(2026);
    expect(calendario.fim).toBe("2027-05-31");
    expect(calendario.datasDasRodadas).toHaveLength(5);
    expect(calendario.janelas).toHaveLength(1);
  });
});

describe("orquestração de eventos", () => {
  const liga = [
    { data: "2027-04-04", competicaoId: "br-a", etapaId: "regular", rodada: 1 },
    { data: "2027-04-18", competicaoId: "br-a", etapaId: "regular", rodada: 2 },
  ];
  const copa = [
    { data: "2027-04-11", competicaoId: "copa-br", etapaId: "oitavas", rodada: 1 },
    { data: "2027-04-04", competicaoId: "copa-br", etapaId: "oitavas", rodada: 1 },
  ];

  it("mescla ordenando por data e encontra o próximo evento", () => {
    const eventos = mesclarEventos([liga, copa]);
    expect(eventos.map((e) => `${e.data}:${e.competicaoId}`)).toEqual([
      "2027-04-04:br-a",
      "2027-04-04:copa-br",
      "2027-04-11:copa-br",
      "2027-04-18:br-a",
    ]);
    expect(proximoEventoMundial(eventos, "2027-04-04")?.data).toBe("2027-04-11");
    expect(proximoEventoMundial(eventos, "2027-04-18")).toBeNull();
  });

  it("detecta o mesmo clube em duas partidas na mesma data", () => {
    const conflitos = conflitosDeData([
      { data: "2027-04-04", mandanteId: 1, visitanteId: 2 },
      { data: "2027-04-04", mandanteId: 3, visitanteId: 1 },
      { data: "2027-04-11", mandanteId: 1, visitanteId: 4 },
    ]);
    expect(conflitos).toEqual([{ data: "2027-04-04", clubeId: 1, quantidadeDePartidas: 2 }]);
  });
});
