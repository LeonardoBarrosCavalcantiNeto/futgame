import { describe, expect, it } from "vitest";
import { gerarPackDePais, rodadasDaFaseRegular } from "../molde-competicao";
import { packSchema } from "../schema-pack";
import { MOLDE_BRASIL } from "./brasil";

describe("molde Brasil", () => {
  it("gera pack válido com A/B/C reais (60 clubes)", () => {
    const pack = gerarPackDePais(MOLDE_BRASIL, 1);
    expect(packSchema.parse(pack)).toBeTruthy();
    expect(pack.competicoes.map((c) => [c.nome, c.nivel])).toEqual([
      ["Série A", 1],
      ["Série B", 2],
      ["Série C", 3],
    ]);
    expect(pack.clubes).toHaveLength(60);
    expect(pack.clubes.some((c) => c.nome === "Flamengo" && c.competicao === "Série A")).toBe(true);
    expect(pack.clubes.some((c) => c.nome === "Santa Cruz" && c.competicao === "Série C")).toBe(
      true,
    );
    // Sem nomes de clubes repetidos entre divisões.
    expect(new Set(pack.clubes.map((c) => c.nome)).size).toBe(pack.clubes.length);
  });

  it("registra o formato real de cada divisão", () => {
    const [a, b, c] = MOLDE_BRASIL.divisoes;
    expect(a && rodadasDaFaseRegular(a)).toBe(38);
    expect(b && rodadasDaFaseRegular(b)).toBe(38);
    expect(c?.formato).toBe("turno-unico");
    expect(c && rodadasDaFaseRegular(c)).toBe(19);
  });
});
