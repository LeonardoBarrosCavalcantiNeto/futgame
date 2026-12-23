import { describe, expect, it } from "vitest";
import { gerarPackDePais, rodadasDaFaseRegular } from "../molde-competicao";
import { packSchema } from "../schema-pack";
import { MOLDE_BRASIL } from "./brasil";

describe("molde Brasil", () => {
  it("gera pack válido com A/B/C/D reais (164 clubes)", () => {
    const pack = gerarPackDePais(MOLDE_BRASIL, 1);
    expect(packSchema.parse(pack)).toBeTruthy();
    expect(pack.competicoes.map((c) => [c.nome, c.nivel])).toEqual([
      ["Série A", 1],
      ["Série B", 2],
      ["Série C", 3],
      ["Série D", 4],
    ]);
    expect(pack.clubes).toHaveLength(164);
    expect(pack.clubes.some((c) => c.nome === "Flamengo" && c.competicao === "Série A")).toBe(true);
    expect(pack.clubes.some((c) => c.nome === "Santa Cruz" && c.competicao === "Série C")).toBe(
      true,
    );
    expect(pack.clubes.some((c) => c.nome === "CSA" && c.competicao === "Série D")).toBe(true);
    // Sem nomes de clubes repetidos entre divisões.
    expect(new Set(pack.clubes.map((c) => c.nome)).size).toBe(pack.clubes.length);
  });

  it("registra o formato real de cada divisão", () => {
    const [a, b, c, d] = MOLDE_BRASIL.divisoes;
    expect(a && rodadasDaFaseRegular(a)).toBe(38);
    expect(b && rodadasDaFaseRegular(b)).toBe(38);
    // C no modelo 2028: 28 clubes em 2 grupos de 14, ida e volta (26 rodadas).
    expect(c?.formato).toBe("grupos");
    expect(c?.clubes).toBe(28);
    expect(c && rodadasDaFaseRegular(c)).toBe(26);
    // D 2026: 96 clubes em 16 grupos de 6, 4 por grupo ao mata-mata.
    expect(d?.formato).toBe("grupos-mata-mata");
    expect(d?.clubes).toBe(96);
    expect(d?.classificadosPorGrupo).toBe(4);
    expect(d && rodadasDaFaseRegular(d)).toBe(10);
  });
});
