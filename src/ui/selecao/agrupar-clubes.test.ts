import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../../core/pack/gerar-pack";
import type { Pack } from "../../core/pack/schema-pack";
import { agruparClubesPorHierarquia, filtrarGruposDeClubes } from "./agrupar-clubes";

/** Pack dev com hierarquia enxertada: CONMEBOL/Brasil (A/B) + UEFA/França (Ligue 1 com 1 clube). */
function packComHierarquia(): Pack {
  const pack = structuredClone(gerarPackDesenvolvimento(1)) as Pack;
  pack.confederacoes = [
    { id: "uefa", nome: "UEFA" },
    { id: "conmebol", nome: "CONMEBOL" },
  ];
  pack.paises = [
    { id: "brasil", nome: "Brasil", confederacaoId: "conmebol" },
    { id: "franca", nome: "França", confederacaoId: "uefa" },
  ];
  for (const competicao of pack.competicoes) {
    competicao.paisId = "brasil";
    competicao.confederacaoId = "conmebol";
  }
  pack.competicoes.push({
    nome: "Ligue 1",
    tipo: "LIGA",
    nivel: 1,
    paisId: "franca",
    confederacaoId: "uefa",
  });
  pack.clubes[0]!.competicao = "Ligue 1";
  return pack;
}

describe("agruparClubesPorHierarquia (continente → país → divisão)", () => {
  it("monta a árvore continente/país/divisão a partir das competições, sem perder clubes", () => {
    const grupos = agruparClubesPorHierarquia(packComHierarquia());

    expect(grupos.map((g) => g.continente)).toEqual(["CONMEBOL", "UEFA"]);
    const conmebol = grupos[0]!;
    expect(conmebol.paises.map((p) => p.pais)).toEqual(["Brasil"]);
    // Divisões em ordem de nível (Série A antes da B), clube movido ficou fora.
    expect(conmebol.paises[0]!.divisoes.map((d) => d.divisao)).toEqual(["Série A", "Série B"]);
    const uefa = grupos[1]!;
    expect(uefa.paises[0]!.pais).toBe("França");
    expect(uefa.paises[0]!.divisoes[0]!.divisao).toBe("Ligue 1");
    expect(uefa.paises[0]!.divisoes[0]!.clubes).toHaveLength(1);

    const total = grupos
      .flatMap((g) => g.paises)
      .flatMap((p) => p.divisoes)
      .reduce((soma, d) => soma + d.clubes.length, 0);
    expect(total).toBe(40);
  });

  it("dentro da divisão, clubes por reputação descrescente", () => {
    const grupos = agruparClubesPorHierarquia(packComHierarquia());
    const serieA = grupos[0]!.paises[0]!.divisoes.find((d) => d.divisao === "Série A")!;

    const reputacoes = serieA.clubes.map((c) => c.reputacao);
    expect(reputacoes).toEqual([...reputacoes].sort((a, b) => b - a));
  });

  it("busca filtra clubes ignorando acento/caixa e poda grupos vazios", () => {
    const grupos = agruparClubesPorHierarquia(packComHierarquia());
    const primeiro = grupos[0]!.paises[0]!.divisoes[0]!.clubes[0]!;

    const filtrados = filtrarGruposDeClubes(
      grupos,
      primeiro.nome.toLowerCase().replace(/[éà]/g, "e"),
    );

    const nomes = filtrados
      .flatMap((g) => g.paises)
      .flatMap((p) => p.divisoes)
      .flatMap((d) => d.clubes.map((c) => c.nome));
    expect(nomes).toContain(primeiro.nome);
    expect(filtrados).toHaveLength(1);
  });

  it("pack sem hierarquia (desenvolvimento) cai em Sem continente/Sem país, sem quebrar", () => {
    const grupos = agruparClubesPorHierarquia(gerarPackDesenvolvimento(1));

    expect(grupos).toHaveLength(1);
    expect(grupos[0]!.continente).toBe("Sem continente");
    expect(grupos[0]!.paises).toHaveLength(1);
    expect(grupos[0]!.paises[0]!.pais).toBe("Sem país");
    expect(grupos[0]!.paises[0]!.divisoes.map((d) => d.divisao)).toEqual(["Série A", "Série B"]);
  });
});
