import { describe, expect, it } from "vitest";
import { gerarPackDePais } from "../core/pack/molde-competicao";
import { MOLDE_BRASIL } from "../core/pack/paises/brasil";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";
import { virarTemporada } from "./servico-virada";

describe("títulos e premiação por posição na virada (8.2B-4)", () => {
  it("campeão de cada liga ganha título e todos os clubes recebem premiação", async () => {
    const banco = await criarBancoDeTeste();
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    await importarPackNoBanco(banco, gerarPackDePais(MOLDE_BRASIL, 1));
    const temporadas2027 = await iniciarTemporada(repositorios, 2027, 42);

    await virarTemporada(repositorios, async () => banco, temporadas2027, "2027-12-31", 42);

    // Um título por liga (4), para o 1º de cada — clube que disputava a liga.
    const titulos = await banco.select<
      { clube_id: number; competicao_id: number; temporada_id: number }[]
    >("SELECT clube_id, competicao_id, temporada_id FROM titulos ORDER BY competicao_id");
    expect(titulos).toHaveLength(4);
    for (const entrada of temporadas2027) {
      const titulo = titulos.find((t) => t.competicao_id === entrada.competicao.id);
      expect(titulo).toBeDefined();
      expect(titulo!.temporada_id).toBe(entrada.temporada.id);
      expect(await repositorios.participacoes.listarIdsDosClubes(entrada.temporada.id)).toContain(
        titulo!.clube_id,
      );
    }

    // Premiação: as faixas pagam até a 40ª posição (8.2B-4) — A/B/C inteiras
    // (68) + top 40 da D = 108 lançamentos; posições além da 40ª não premiam.
    const lancamentos = await banco.select<{ valor: number; descricao: string }[]>(
      "SELECT valor, descricao FROM financas WHERE categoria = 'PREMIACAO'",
    );
    expect(lancamentos).toHaveLength(108);
    const daSerieA = lancamentos.filter((l) => l.descricao.includes("Série A"));
    expect(daSerieA).toHaveLength(20);
    expect(daSerieA.find((l) => l.descricao.includes("campeão da"))!.valor).toBe(2000000);
    expect(daSerieA.find((l) => l.descricao.includes("vice-campeão"))!.valor).toBe(1000000);
    expect(daSerieA.find((l) => l.descricao.includes("3º lugar"))!.valor).toBe(800000);
    // Segunda divisão premia pela base do nível (800k no topo).
    const daSerieB = lancamentos.filter((l) => l.descricao.includes("Série B"));
    expect(daSerieB.find((l) => l.descricao.includes("campeão da"))!.valor).toBe(800000);
  });

  it("virada retomada (temporadas do ano novo já existem) não duplica título nem prêmio", async () => {
    const banco = await criarBancoDeTeste();
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    await importarPackNoBanco(banco, gerarPackDePais(MOLDE_BRASIL, 1));
    const temporadas2027 = await iniciarTemporada(repositorios, 2027, 42);

    await virarTemporada(repositorios, async () => banco, temporadas2027, "2027-12-31", 42);
    await virarTemporada(repositorios, async () => banco, temporadas2027, "2027-12-31", 42);

    const titulos = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM titulos",
    );
    expect(titulos[0]?.total).toBe(4);
    const lancamentos = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM financas WHERE categoria = 'PREMIACAO'",
    );
    expect(lancamentos[0]?.total).toBe(108);
  });
});
