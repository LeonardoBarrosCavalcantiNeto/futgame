import { describe, expect, it } from "vitest";
import { dataFimDoEmprestimo, validarEmprestimo } from "./emprestimo";

describe("empréstimo", () => {
  it("6/12/24 meses a partir do início", () => {
    expect(dataFimDoEmprestimo("2027-01-01", 6)).toBe("2027-06-30");
    expect(dataFimDoEmprestimo("2027-01-01", 12)).toBe("2027-12-27");
    expect(dataFimDoEmprestimo("2027-01-01", 24)).toBe("2028-12-21");
  });

  it("valida duração e opção de compra", () => {
    expect(() => validarEmprestimo(9, false, null)).toThrow();
    expect(() => validarEmprestimo(12, true, null)).toThrow();
    expect(() => validarEmprestimo(12, true, -1)).toThrow();
    expect(() => validarEmprestimo(12, false, 1000)).toThrow();
    expect(() => validarEmprestimo(12, true, 1000)).not.toThrow();
    expect(() => validarEmprestimo(6, false, null)).not.toThrow();
  });
});
