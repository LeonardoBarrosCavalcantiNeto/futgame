import { describe, expect, it } from "vitest";
import { orcamentoInicialDoClube } from "./orcamento-clube";

describe("orcamentoInicialDoClube", () => {
  it("escala com a reputação na ordem dos valores de mercado", () => {
    expect(orcamentoInicialDoClube(85)).toBe(3750000);
    expect(orcamentoInicialDoClube(68)).toBe(1634000);
    expect(orcamentoInicialDoClube(54)).toBe(542000);
    expect(orcamentoInicialDoClube(85)).toBeGreaterThan(orcamentoInicialDoClube(68));
    expect(orcamentoInicialDoClube(68)).toBeGreaterThan(orcamentoInicialDoClube(54));
  });

  it("respeita o piso de 150 mil para reputações baixas", () => {
    expect(orcamentoInicialDoClube(40)).toBe(150000);
    expect(orcamentoInicialDoClube(0)).toBe(150000);
  });
});
