import { describe, expect, it } from "vitest";
import { MOLDE_BRASIL } from "../core/pack/paises/brasil";
import { gerarPackDePais } from "../core/pack/molde-competicao";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";
import { virarTemporada } from "./servico-virada";

describe("histórico de divisões derivado das participações (8.2B)", () => {
  it("após a virada, a divisão anterior continua consultável e a nova divisão vem das participações", async () => {
    const banco = await criarBancoDeTeste();
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    await importarPackNoBanco(banco, gerarPackDePais(MOLDE_BRASIL, 1));

    const temporadas2027 = await iniciarTemporada(repositorios, 2027, 42);
    const serieA2027 = temporadas2027.find((t) => t.competicao.nome === "Série A")!;

    // Acesso/rebaixamento congelado: A 0↑/4↓, B 4↑/4↓, C 4↑/6↓, D 6↑/0↓ → 28 movimentações.
    const virada = await virarTemporada(
      repositorios,
      async () => banco,
      temporadas2027,
      "2027-12-31",
      42,
    );
    expect(virada.anoNovo).toBe(2028);
    expect(virada.movimentacoes).toHaveLength(28);

    // Regressão do acesso/rebaixamento nas PARTICIPAÇÕES (8.2B-2): os totais
    // por divisão se mantêm (20/20/28/96) nas participações da temporada nova.
    const esperadoPorDivisao: Record<string, number> = {
      "Série A": 20,
      "Série B": 20,
      "Série C": 28,
      "Série D": 96,
    };
    for (const entrada of virada.temporadas) {
      expect(
        await repositorios.participacoes.listarIdsDosClubes(entrada.temporada.id),
      ).toHaveLength(esperadoPorDivisao[entrada.competicao.nome]);
    }

    // Um clube que desceu da Série A (origem Série A, destino Série B):
    const rebaixado = virada.movimentacoes.find(
      (m) => m.origemId === serieA2027.competicao.id,
    )!.clubeId;

    // Histórico do clube: 2 divisões, da mais recente (Série B 2028) para a antiga.
    const historico = await repositorios.participacoes.listarLigasDoClube(rebaixado);
    expect(historico).toHaveLength(2);
    expect(historico[0]).toMatchObject({ ano: 2028, competicaoNome: "Série B" });
    expect(historico[1]).toMatchObject({ ano: 2027, competicaoNome: "Série A" });

    // Divisão vigente na temporada nova = a participação da temporada (Série B).
    const temporadaB2028 = virada.temporadas.find((t) => t.competicao.nome === "Série B")!;
    const vigente = await repositorios.participacoes.divisaoDoClube(
      rebaixado,
      temporadaB2028.temporada.id,
    );
    expect(vigente?.competicaoNome).toBe("Série B");

    // E a divisão ANTERIOR continua consultável pela temporada antiga (não foi
    // sobrescrita pelo atalho `competicao_id`, que mudou para a Série B).
    const anterior = await repositorios.participacoes.divisaoDoClube(
      rebaixado,
      serieA2027.temporada.id,
    );
    expect(anterior?.competicaoNome).toBe("Série A");

    // Atalho legado CONGELADO (8.2B-2): com participações reais, a virada não
    // faz UPDATE em `competicao_id` — o clube "continua" na Série A no atalho,
    // e a divisão real vem da participação da temporada (Série B, acima).
    const atalho = await banco.select<{ competicao_id: number }[]>(
      "SELECT competicao_id FROM clubes WHERE id = $1",
      [rebaixado],
    );
    expect(atalho[0]?.competicao_id).toBe(serieA2027.competicao.id);

    // A participação ANTIGA (Série A 2027) é histórico: continua lá. A NOVA
    // (2028) é que separa os clubes: rebaixado só na Série B de 2028.
    const temporadaA2028 = virada.temporadas.find((t) => t.competicao.nome === "Série A")!;
    expect(
      await repositorios.participacoes.listarIdsDosClubes(temporadaB2028.temporada.id),
    ).toContain(rebaixado);
    expect(
      await repositorios.participacoes.listarIdsDosClubes(temporadaA2028.temporada.id),
    ).not.toContain(rebaixado);
    expect(await repositorios.participacoes.listarIdsDosClubes(serieA2027.temporada.id)).toContain(
      rebaixado,
    );
  });

  it("clube sem participação na temporada aparece sem divisão (não some)", async () => {
    const banco = await criarBancoDeTeste();
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    await importarPackNoBanco(banco, gerarPackDePais(MOLDE_BRASIL, 1));
    const temporadas = await iniciarTemporada(repositorios, 2027, 42);

    // Clube fora de qualquer competição (representável desde a 8.2A).
    const r = await banco.execute(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao)
       VALUES ('Clube Suspenso', 'CSU', '#000000', '#ffffff', 40)`,
    );
    const semDivisao = r.lastInsertId as number;

    const divisao = await repositorios.participacoes.divisaoDoClube(
      semDivisao,
      temporadas[0]!.temporada.id,
    );
    expect(divisao).toBeNull();
    expect(await repositorios.participacoes.listarLigasDoClube(semDivisao)).toEqual([]);
  });
});
