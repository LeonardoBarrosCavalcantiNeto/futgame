import { describe, expect, it } from "vitest";
import {
  desempatesEmOrdem,
  etapasEmOrdem,
  temporadaCruzaAnos,
  validarEtapas,
  type Etapa,
  type TemporadaMundial,
} from "./mundial";

function etapa(parcial: Partial<Etapa> & Pick<Etapa, "id" | "nome" | "sequencia">): Etapa {
  return {
    temporadaId: "br-serie-a-2027",
    tipo: "liga",
    partidasPorConfronto: 2,
    mandoInvertido: true,
    quantidadeParticipantes: 20,
    pontosVitoria: 3,
    pontosEmpate: 1,
    pontosDerrota: 0,
    ...parcial,
  };
}

describe("modelos mundiais", () => {
  it("temporada cruzando anos é detectada pelas datas", () => {
    const civil: TemporadaMundial = {
      id: "t1",
      competicaoId: "br-a",
      nome: "2027",
      dataInicio: "2027-01-01",
      dataFim: "2027-12-31",
      status: "planejada",
      fonteRegulamentoUrl: null,
      versaoRegulamentoData: null,
    };
    const europeia: TemporadaMundial = {
      ...civil,
      id: "t2",
      nome: "2026/27",
      dataInicio: "2026-08-01",
      dataFim: "2027-05-31",
    };
    expect(temporadaCruzaAnos(civil)).toBe(false);
    expect(temporadaCruzaAnos(europeia)).toBe(true);
  });

  it("ordena etapas pela sequência e rejeita duplicidades", () => {
    const etapas = [
      etapa({ id: "final", nome: "Final", sequencia: 2, tipo: "final" }),
      etapa({ id: "regular", nome: "Fase regular", sequencia: 1 }),
    ];
    expect(etapasEmOrdem(etapas).map((e) => e.id)).toEqual(["regular", "final"]);
    expect(() => validarEtapas(etapas)).not.toThrow();

    expect(() =>
      validarEtapas([
        etapa({ id: "a", nome: "A", sequencia: 1 }),
        etapa({ id: "b", nome: "B", sequencia: 1 }),
      ]),
    ).toThrow(/sequência 1/);
    expect(() =>
      validarEtapas([
        etapa({ id: "a", nome: "A", sequencia: 1 }),
        etapa({ id: "a", nome: "B", sequencia: 2 }),
      ]),
    ).toThrow(/repetida/);
    expect(() => validarEtapas([etapa({ id: "a", nome: "A", sequencia: 0 })])).toThrow(
      /Sequência inválida/,
    );
  });

  it("ordena desempates pela prioridade", () => {
    const regras = desempatesEmOrdem([
      {
        etapaId: "e1",
        prioridade: 3,
        criterio: "confronto-direto",
        escopo: "confronto-direto",
        direcao: "desc",
      },
      { etapaId: "e1", prioridade: 1, criterio: "pontos", escopo: "geral", direcao: "desc" },
      { etapaId: "e1", prioridade: 2, criterio: "vitorias", escopo: "geral", direcao: "desc" },
    ]);
    expect(regras.map((r) => r.criterio)).toEqual(["pontos", "vitorias", "confronto-direto"]);
  });
});
