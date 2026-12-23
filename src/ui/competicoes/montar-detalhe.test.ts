import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../../core/pack/gerar-pack";
import { criarBancoDeTeste } from "../../data/banco-de-teste";
import { importarPackNoBanco } from "../../data/importador-pack";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "../../data/servico-temporada";
import { montarDetalheLiga } from "./montar-detalhe";

describe("montarDetalheLiga sob demanda (8.7-2)", () => {
  it("monta só a competição pedida: lê partidas apenas da temporada alvo", async () => {
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    const temporadas = await iniciarTemporada(repositorios, 2027, 1);
    const serieA = temporadas.find((t) => t.competicao.nome === "Série A")!;
    const serieB = temporadas.find((t) => t.competicao.nome === "Série B")!;

    // Conta quais temporadas têm as partidas lidas para montar o detalhe.
    const lidas: number[] = [];
    const partidasOriginais = repositorios.partidas.listarDaTemporada;
    repositorios.partidas.listarDaTemporada = async (temporadaId: number) => {
      lidas.push(temporadaId);
      return partidasOriginais(temporadaId);
    };
    const nomes = new Map(
      (await banco.select<{ id: number; nome: string }[]>("SELECT id, nome FROM clubes")).map(
        (c) => [c.id, c.nome],
      ),
    );

    const detalhe = await montarDetalheLiga(
      repositorios,
      serieA.competicao,
      serieA.temporada,
      nomes,
    );

    expect(detalhe.nome).toBe("Série A");
    expect(detalhe.classificacao).toHaveLength(20);
    expect(lidas).toEqual([serieA.temporada.id]);
    expect(lidas).not.toContain(serieB.temporada.id);
  });
});
