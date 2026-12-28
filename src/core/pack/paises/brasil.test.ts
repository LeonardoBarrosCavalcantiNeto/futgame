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
      ["Copa do Brasil", null],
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

  it("declara grupos fixos na C (a/b) e na D (a..p), nada nas séries de pontos corridos (9.6)", () => {
    const pack = gerarPackDePais(MOLDE_BRASIL, 1);
    const clubesDaDivisao = (nome: string) => pack.clubes.filter((c) => c.competicao === nome);

    const d = clubesDaDivisao("Série D");
    expect(d.every((c) => c.grupo !== undefined)).toBe(true);
    const contagemD = new Map<string, number>();
    for (const c of d) contagemD.set(c.grupo!, (contagemD.get(c.grupo!) ?? 0) + 1);
    expect(contagemD.size).toBe(16);
    expect([...contagemD.values()]).toEqual(Array.from({ length: 16 }, () => 6));
    expect(contagemD.get("a")).toBe(6);
    expect(contagemD.get("p")).toBe(6);

    const c = clubesDaDivisao("Série C");
    expect(new Set(c.map((x) => x.grupo))).toEqual(new Set(["a", "b"]));
    expect(c.filter((x) => x.grupo === "a")).toHaveLength(14);

    expect(clubesDaDivisao("Série A").every((x) => x.grupo === undefined)).toBe(true);
    expect(clubesDaDivisao("Série B").every((x) => x.grupo === undefined)).toBe(true);
  });

  it("registra o formato real de cada divisão", () => {
    const [a, b, c, d] = MOLDE_BRASIL.divisoes;
    expect(a && rodadasDaFaseRegular(a)).toBe(38);
    expect(b && rodadasDaFaseRegular(b)).toBe(38);
    // C no modelo 2028: 28 clubes em 2 grupos de 14, ida e volta (26 rodadas),
    // com segunda fase de grupos (2 grupos de 4) para os 4 melhores de cada um.
    expect(c?.formato).toBe("grupos-duas-fases");
    expect(c?.clubes).toBe(28);
    expect(c && rodadasDaFaseRegular(c)).toBe(26);
    const packC = gerarPackDePais(MOLDE_BRASIL, 1).competicoes.find((x) => x.nome === "Série C")!;
    expect(packC.etapas).toHaveLength(2);
    expect(packC.etapas?.[1]).toMatchObject({
      tipo: "grupo",
      quantidadeParticipantes: 8,
      partidasPorConfronto: 2,
    });
    expect(packC.etapas?.[1]?.grupos?.map((g) => g.id)).toEqual(["c", "d"]);
    // D 2026: 96 clubes em 16 grupos de 6, 4 por grupo ao mata-mata.
    expect(d?.formato).toBe("grupos-mata-mata");
    expect(d?.clubes).toBe(96);
    expect(d?.classificadosPorGrupo).toBe(4);
    expect(d && rodadasDaFaseRegular(d)).toBe(10);
    // Playoff de vagas da D: 2 vagas decididas pelos perdedores das quartas (4 clubes).
    const packD = gerarPackDePais(MOLDE_BRASIL, 1).competicoes.find((x) => x.nome === "Série D")!;
    expect(packD.etapas).toHaveLength(3);
    expect(packD.etapas?.[2]).toMatchObject({
      tipo: "playoff",
      quantidadeParticipantes: 4,
      partidasPorConfronto: 2,
    });
  });
});
