import { describe, expect, it } from "vitest";
import { dataFimDoEmprestimo, validarEmprestimo } from "./emprestimo";

describe("empréstimo", () => {
  it("6/12/24 meses a partir do início", () => {
    expect(dataFimDoEmprestimo("2027-01-01", 6)).toBe("2027-06-30");
    expect(dataFimDoEmprestimo("2027-01-01", 12)).toBe("2027-12-27");
    expect(dataFimDoEmprestimo("2027-01-01", 24)).toBe("2028-12-21");
  });

  it("valida duração e opção de compra", () => {
    // Contrato longo de origem (2029) cobre qualquer duração abaixo.
    expect(() => validarEmprestimo(9, false, null, "2027-01-01", "2029-01-01")).toThrow();
    expect(() => validarEmprestimo(12, true, null, "2027-01-01", "2029-01-01")).toThrow();
    expect(() => validarEmprestimo(12, true, -1, "2027-01-01", "2029-01-01")).toThrow();
    expect(() => validarEmprestimo(12, false, 1000, "2027-01-01", "2029-01-01")).toThrow();
    expect(() => validarEmprestimo(12, true, 1000, "2027-01-01", "2029-01-01")).not.toThrow();
    expect(() => validarEmprestimo(6, false, null, "2027-01-01", "2029-01-01")).not.toThrow();
  });

  it("exige pelo menos 2 meses de contrato além do fim do empréstimo", () => {
    // Empréstimo de 12 meses a partir de 2027-01-01 acaba em 2027-12-27;
    // contrato até 2028-02-25 (12 meses) não basta; até 2028-03-01 basta.
    expect(() => validarEmprestimo(12, false, null, "2027-01-01", "2028-01-01")).toThrow();
    expect(() => validarEmprestimo(12, false, null, "2027-01-01", "2028-03-01")).not.toThrow();
  });
});
