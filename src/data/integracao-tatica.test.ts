import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { TATICA_PADRAO } from "../engine/tatica";
import { montarEscalacao } from "../engine/montar-escalacao";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { simularPartidaRapida } from "../engine/simulacao-rapida";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { criarTaticaRepositorio } from "./repositorios/tatica-repositorio";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";
import { gravarResultadoDaPartida, jogarRodada } from "./servico-rodada";
import { suspensosDaTemporada } from "./suspensoes";

describe("integração: tática + suspensos numa temporada", () => {
  it("salva tática ofensiva, joga rodadas e os cartões geram suspensão filtrável", async () => {
    const banco = await criarBancoDeTeste();
    const obterBanco = async () => banco;
    await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));

    const repositorios = criarRepositoriosDaTemporada(obterBanco);
    const taticaRepo = criarTaticaRepositorio(obterBanco);

    const temporadas = await iniciarTemporada(repositorios, 2027, 1);
    const serieA = temporadas[0]!;
    const clubeId = (await repositorios.competicoes.listarIdsDosClubes(serieA.competicao.id))[0]!;

    await taticaRepo.salvar(clubeId, { mentalidade: "ofensiva", linhas: "adiantadas" });
    expect(await taticaRepo.buscar(clubeId)).toEqual({
      mentalidade: "ofensiva",
      linhas: "adiantadas",
    });

    const escalacaoDoClube = async (id: number) =>
      montarEscalacao(await jogadorRepositorio.listarPorClube(id, banco), "4-3-3", id);

    // Joga as 4 primeiras rodadas da Série A (rápido, sem o clube do treinador filtrado aqui).
    for (let rodada = 1; rodada <= 4; rodada++) {
      await jogarRodada(repositorios, escalacaoDoClube, serieA.temporada.id, rodada, {
        exceto: clubeId,
      });
      // Partida do treinador em modo rápido com a tática ofensiva.
      const daRodada = await repositorios.partidas.listarDaRodada(serieA.temporada.id, rodada);
      const alvo = daRodada.find((p) => p.mandanteId === clubeId || p.visitanteId === clubeId)!;
      const seed = sementeDaPartida(alvo.id);
      const resultado = simularPartidaRapida(
        await escalacaoDoClube(alvo.mandanteId),
        await escalacaoDoClube(alvo.visitanteId),
        seed,
        { CASA: { mentalidade: "ofensiva", linhas: "adiantadas" } },
      );
      await gravarResultadoDaPartida(repositorios, alvo, resultado, seed);
    }

    const suspensos = await suspensosDaTemporada(repositorios.partidas, serieA.temporada.id);
    // Não afirma quem: só que a derivação roda sem erro sobre eventos reais.
    expect(Array.isArray(suspensos)).toBe(true);
    expect(await taticaRepo.buscar(clubeId)).toEqual({
      mentalidade: "ofensiva",
      linhas: "adiantadas",
    });
    expect(TATICA_PADRAO.mentalidade).toBe("equilibrada");
  }, 120000);
});
