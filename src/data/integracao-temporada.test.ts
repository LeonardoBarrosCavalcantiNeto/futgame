import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { montarEscalacao } from "../engine/montar-escalacao";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { simularPartidaRapida } from "../engine/simulacao-rapida";
import { criarBancoDeTeste } from "./banco-de-teste";
import { classificacaoDaTemporada } from "./classificacao-da-temporada";
import { importarPackNoBanco } from "./importador-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { gravarResultadoDaPartida, jogarRodada, type EscalacaoDoClube } from "./servico-rodada";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";
import { virarTemporada } from "./servico-virada";

describe("integração: temporada completa com virada", () => {
  it("joga as 38 rodadas das duas ligas, vira a temporada e confere o sobe e desce", async () => {
    const banco = await criarBancoDeTeste();
    const obterBanco = async () => banco;
    await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));

    const repositorios = criarRepositoriosDaTemporada(obterBanco);
    const escalacaoDoClube: EscalacaoDoClube = async (clubeId) =>
      montarEscalacao(await jogadorRepositorio.listarPorClube(clubeId, banco), "4-3-3", clubeId);

    const temporadas = await iniciarTemporada(repositorios, 2027, 1);
    const serieA = temporadas.find((t) => t.competicao.nome === "Série A")!;
    const serieB = temporadas.find((t) => t.competicao.nome === "Série B")!;
    if (!serieA || !serieB) throw new Error("Ligas não criadas.");
    // 4 estaduais (9.40b) fecham o lote de 6 campeonatos anuais.
    expect(temporadas).toHaveLength(6);

    // Clube do treinador: o primeiro da Série A (id determinístico do pack).
    const clubeDoTreinador = (
      await repositorios.competicoes.listarIdsDosClubes(serieA.competicao.id)
    )[0];
    if (clubeDoTreinador === undefined) throw new Error("Série A sem clubes.");

    async function gravarPartidaDoTreinador(rodada: number): Promise<void> {
      const daRodada = await repositorios.partidas.listarDaRodada(serieA.temporada.id, rodada);
      const alvo = daRodada.find(
        (partida) =>
          partida.mandanteId === clubeDoTreinador || partida.visitanteId === clubeDoTreinador,
      );
      if (!alvo) throw new Error(`Rodada ${rodada} sem a partida do treinador.`);
      const seed = sementeDaPartida(alvo.id);
      const resultado = simularPartidaRapida(
        await escalacaoDoClube(alvo.mandanteId),
        await escalacaoDoClube(alvo.visitanteId),
        seed,
      );
      await gravarResultadoDaPartida(repositorios, alvo, resultado, seed);
    }

    for (let rodada = 1; rodada <= 38; rodada++) {
      await jogarRodada(repositorios, escalacaoDoClube, serieA.temporada.id, rodada, {
        exceto: clubeDoTreinador,
      });
      await gravarPartidaDoTreinador(rodada);
      await jogarRodada(repositorios, escalacaoDoClube, serieB.temporada.id, rodada);
    }

    const partidas2027 = [
      ...(await repositorios.partidas.listarDaTemporada(serieA.temporada.id)),
      ...(await repositorios.partidas.listarDaTemporada(serieB.temporada.id)),
    ];
    expect(partidas2027).toHaveLength(760);
    expect(partidas2027.every((p) => p.status === "FINALIZADA")).toBe(true);
    expect(await repositorios.partidas.proximaRodadaPendente(serieA.temporada.id)).toBeNull();
    expect(await repositorios.partidas.proximaRodadaPendente(serieB.temporada.id)).toBeNull();
    expect((await repositorios.temporadas.buscar(serieA.competicao.id, 2027))?.status).toBe(
      "ENCERRADA",
    );
    expect((await repositorios.temporadas.buscar(serieB.competicao.id, 2027))?.status).toBe(
      "ENCERRADA",
    );

    const tabelaA = await classificacaoDaTemporada(
      repositorios.competicoes,
      repositorios.partidas,
      serieA.competicao.id,
      serieA.temporada.id,
    );
    const tabelaB = await classificacaoDaTemporada(
      repositorios.competicoes,
      repositorios.partidas,
      serieB.competicao.id,
      serieB.temporada.id,
    );
    expect(tabelaA).toHaveLength(20);
    expect(tabelaB).toHaveLength(20);
    expect(tabelaA.every((linha) => linha.jogos === 38)).toBe(true);
    expect(tabelaB.every((linha) => linha.jogos === 38)).toBe(true);

    const descem = tabelaA.slice(-4).map((linha) => linha.clubeId);
    const sobem = tabelaB.slice(0, 4).map((linha) => linha.clubeId);

    const virada = await virarTemporada(repositorios, obterBanco, temporadas, "2027-12-31", 2028);

    expect(virada.anoAnterior).toBe(2027);
    expect(virada.anoNovo).toBe(2028);
    expect(virada.movimentacoes).toHaveLength(8);
    expect(new Set(virada.movimentacoes.map((m) => m.clubeId)).size).toBe(8);
    expect(
      new Set(
        virada.movimentacoes
          .filter((m) => m.destinoId === serieB.competicao.id)
          .map((m) => m.clubeId),
      ),
    ).toEqual(new Set(descem));
    expect(
      new Set(
        virada.movimentacoes
          .filter((m) => m.destinoId === serieA.competicao.id)
          .map((m) => m.clubeId),
      ),
    ).toEqual(new Set(sobem));

    const idsA2028 = await repositorios.competicoes.listarIdsDosClubes(serieA.competicao.id);
    const idsB2028 = await repositorios.competicoes.listarIdsDosClubes(serieB.competicao.id);
    expect(idsA2028).toHaveLength(20);
    expect(idsB2028).toHaveLength(20);
    for (const clubeId of sobem) expect(idsA2028).toContain(clubeId);
    for (const clubeId of descem) expect(idsB2028).toContain(clubeId);
    for (const clubeId of descem) expect(idsA2028).not.toContain(clubeId);
    for (const clubeId of sobem) expect(idsB2028).not.toContain(clubeId);

    expect(virada.temporadas).toHaveLength(6);
    for (const temporada of virada.temporadas) {
      expect(temporada.temporada.ano).toBe(2028);
      expect(await repositorios.partidas.listarDaTemporada(temporada.temporada.id)).toHaveLength(
        temporada.competicao.tipo === "LIGA" ? 380 : 90,
      );
    }

    console.log("Temporada completa + virada OK:", {
      descem,
      sobem,
      movimentacoes: virada.movimentacoes.length,
    });
  }, 180000);
});
