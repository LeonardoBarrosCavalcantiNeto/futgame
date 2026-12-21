import { describe, expect, it } from "vitest";
import {
  CATALOGO_DE_FORMATOS,
  formatoPorId,
  formatosPorCategoria,
  validarCatalogoDeFormatos,
  validarParametrosDeFormato,
} from "./catalogo-formatos";

describe("catálogo de formatos (task 7.2)", () => {
  it("contém todos os formatos documentados: 15 ligas, 18 copas, 10 híbridos, 9 playoffs, 12 especiais", () => {
    expect(formatosPorCategoria(CATALOGO_DE_FORMATOS, "liga")).toHaveLength(15);
    expect(formatosPorCategoria(CATALOGO_DE_FORMATOS, "copa")).toHaveLength(18);
    expect(formatosPorCategoria(CATALOGO_DE_FORMATOS, "hibrido")).toHaveLength(10);
    expect(formatosPorCategoria(CATALOGO_DE_FORMATOS, "playoff")).toHaveLength(9);
    expect(formatosPorCategoria(CATALOGO_DE_FORMATOS, "especial")).toHaveLength(12);
    expect(CATALOGO_DE_FORMATOS).toHaveLength(64);
  });

  it("valida o catálogo inteiro (ids únicos, mecanismos conhecidos, justificativas)", () => {
    expect(() => validarCatalogoDeFormatos()).not.toThrow();
  });

  it("rejeita id repetido, mecanismo desconhecido e pendente sem justificativa", () => {
    const [primeiro] = CATALOGO_DE_FORMATOS;
    expect(() => validarCatalogoDeFormatos([primeiro!, primeiro!])).toThrow(/repetido/);
    expect(() =>
      validarCatalogoDeFormatos([{ ...primeiro!, id: "x", mecanismos: ["inexistente" as never] }]),
    ).toThrow(/desconhecido/);
    expect(() =>
      validarCatalogoDeFormatos([
        { ...primeiro!, id: "y", status: "pendente", justificativaStatus: undefined },
      ]),
    ).toThrow(/justificativa/);
  });

  it("turno/returno, os dois formatos de liga em grupos, liga+playoffs, grupos+mata-mata e o suíço de liga estão implementados; o resto declara o porquê", () => {
    const implementados = CATALOGO_DE_FORMATOS.filter((f) => f.status === "implementado");
    expect(implementados.map((f) => f.id)).toEqual([
      "liga-turno-returno",
      "liga-turno-unico-grupos",
      "liga-grupos-turno-returno",
      "hibrido-grupos-mata-mata",
      "hibrido-liga-playoffs",
      "sistema-suico",
    ]);
    for (const formato of CATALOGO_DE_FORMATOS) {
      if (formato.status !== "implementado") {
        expect(formato.justificativaStatus && formato.justificativaStatus.length).toBeGreaterThan(
          10,
        );
      }
    }
  });

  it("formatos parecidos continuam distintos e decompõem em mecanismos", () => {
    // Liga turno único ≠ grupos com turno único; suíço de copa ≠ especial suíço.
    const turnoUnico = formatoPorId(CATALOGO_DE_FORMATOS, "liga-turno-unico");
    const gruposUnico = formatoPorId(CATALOGO_DE_FORMATOS, "liga-turno-unico-grupos");
    expect(turnoUnico.mecanismos).toEqual(["round_robin"]);
    expect(gruposUnico.mecanismos).toEqual(["group_stage"]);

    const suicoCopa = formatoPorId(CATALOGO_DE_FORMATOS, "copa-suico");
    const suicoEspecial = formatoPorId(CATALOGO_DE_FORMATOS, "sistema-suico");
    expect(suicoCopa.id).not.toBe(suicoEspecial.id);
    expect(suicoCopa.mecanismos).toEqual(suicoEspecial.mecanismos);

    const hibrido = formatoPorId(CATALOGO_DE_FORMATOS, "hibrido-fase-liga-playoffs");
    expect(hibrido.mecanismos).toEqual(["league_phase", "playoff"]);
  });

  it("exige os parâmetros declarados de cada formato", () => {
    const playoffs = formatoPorId(CATALOGO_DE_FORMATOS, "hibrido-liga-playoffs");
    expect(() =>
      validarParametrosDeFormato(playoffs, { participantes: 30, classificadosPlayoffs: 18 }),
    ).not.toThrow();
    expect(() => validarParametrosDeFormato(playoffs, { participantes: 30 })).toThrow(
      /classificadosPlayoffs/,
    );
    expect(() => formatoPorId(CATALOGO_DE_FORMATOS, "nao-existe")).toThrow(/não está no catálogo/);
  });
});
