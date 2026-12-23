import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { gerarPackDePais } from "../core/pack/molde-competicao";
import { MOLDE_BRASIL } from "../core/pack/paises/brasil";
import { criarBancoDeTeste } from "./banco-de-teste";
import { clubeIdsDaTemporada } from "./classificacao-da-temporada";
import { importarPackNoBanco } from "./importador-pack";
import { abrirTemporadas } from "./servico-carreira";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";

async function prepararBrasil() {
  const banco = await criarBancoDeTeste();
  await importarPackNoBanco(banco, gerarPackDePais(MOLDE_BRASIL, 1));
  return { banco, repositorios: criarRepositoriosDaTemporada(async () => banco) };
}

describe("backfill de participações para saves antigos formato 2 (8.2B-3)", () => {
  it("save com etapas materializadas e zero participações ganha as de liga ao abrir a temporada", async () => {
    const { banco, repositorios } = await prepararBrasil();
    // Save criado antes da 8.3-1: temporadas e etapas existem, participações não.
    const criadas = await iniciarTemporada(repositorios, 2027, 42);
    await banco.execute("DELETE FROM participacoes");

    // Carregar o save cai na recarga da temporada do ano — é o backfill.
    const carregadas = await abrirTemporadas(repositorios, "2027-06-15", 7);
    expect(carregadas.map((t) => t.temporada.id).sort()).toEqual(
      criadas.map((t) => t.temporada.id).sort(),
    );

    // 164 participações de liga (20+20+28+96), os mesmos clubes do atalho,
    // divisão vigente consultável e sem grupo (sem re-sorteio de grupos).
    const esperadoPorDivisao: Record<string, number> = {
      "Série A": 20,
      "Série B": 20,
      "Série C": 28,
      "Série D": 96,
    };
    for (const { competicao, temporada } of carregadas) {
      const clubes = await repositorios.participacoes.listarIdsDosClubes(temporada.id);
      expect(clubes).toHaveLength(esperadoPorDivisao[competicao.nome]);
      expect(clubes).toEqual(await repositorios.competicoes.listarIdsDosClubes(competicao.id));
      const divisao = await repositorios.participacoes.divisaoDoClube(clubes[0]!, temporada.id);
      expect(divisao?.competicaoId).toBe(competicao.id);
      expect(divisao?.grupoId).toBeNull();
      expect(await repositorios.participacoes.listarLigasDoClube(clubes[0]!)).not.toHaveLength(0);
    }
  });

  it("reabrir a temporada não duplica o backfill", async () => {
    const { banco, repositorios } = await prepararBrasil();
    await iniciarTemporada(repositorios, 2027, 42);
    await banco.execute("DELETE FROM participacoes");

    await abrirTemporadas(repositorios, "2027-06-15", 7);
    await abrirTemporadas(repositorios, "2027-07-20", 9);

    const total = await banco.select<{ total: number }[]>(
      `SELECT COUNT(*) AS total
         FROM participacoes p
         JOIN etapas e ON e.id = p.etapa_id
         JOIN temporadas t ON t.id = e.temporada_id
         JOIN competicoes c ON c.id = t.competicao_id
        WHERE c.tipo = 'LIGA'`,
    );
    // 164 clubes nas 4 divisões — nem uma linha a mais na reabertura.
    expect(total[0]?.total).toBe(164);
  });

  it("formato 1 (sem etapas) segue sem participação de liga, lendo pelo atalho", async () => {
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    await iniciarTemporada(repositorios, 2027, 42);

    await abrirTemporadas(repositorios, "2027-06-15", 7);

    const serieA = (await repositorios.competicoes.listar()).find((c) => c.nome === "Série A")!;
    const temporada = await repositorios.temporadas.buscar(serieA.id, 2027);
    expect(temporada).not.toBeNull();
    // Sem participação de liga — e a leitura cai no atalho `competicao_id`.
    expect(await repositorios.participacoes.listarIdsDosClubes(temporada!.id)).toEqual([]);
    expect(
      await clubeIdsDaTemporada(
        repositorios.competicoes,
        repositorios.participacoes,
        serieA.id,
        temporada!.id,
      ),
    ).toHaveLength(20);
  });
});
