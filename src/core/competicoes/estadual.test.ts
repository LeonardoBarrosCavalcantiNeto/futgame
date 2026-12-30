import { describe, expect, it } from "vitest";
import { FEDERACOES_COM_TRES_VAGAS, vagasDoEstadualPorFederacao } from "./estadual";

describe("critério de vagas do estadual por federação (9.28)", () => {
  it("São Paulo (1º no RNF) recebe 4 vagas", () => {
    expect(vagasDoEstadualPorFederacao("SP")).toBe(4);
  });

  it("federações do 2º ao 9º recebem 3 vagas cada", () => {
    expect(FEDERACOES_COM_TRES_VAGAS).toEqual(["RJ", "MG", "RS", "PR", "CE", "GO", "SC", "BA"]);
    for (const uf of FEDERACOES_COM_TRES_VAGAS) {
      expect(vagasDoEstadualPorFederacao(uf)).toBe(3);
    }
  });

  it("demais estados (10º ao 27º) recebem 2 vagas; sigla é tolerante a caixa/espaços", () => {
    for (const uf of ["AC", "AM", "AP", "DF", "PB", "PI", "RO", "RR", "TO"]) {
      expect(vagasDoEstadualPorFederacao(uf)).toBe(2);
    }
    expect(vagasDoEstadualPorFederacao(" sp ")).toBe(4);
    expect(vagasDoEstadualPorFederacao("rj")).toBe(3);
  });
});
