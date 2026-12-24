import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { criarBancoDeTeste } from "./banco-de-teste";
import { classificacaoDaTemporada } from "./classificacao-da-temporada";
import { importarPackNoBanco } from "./importador-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import {
  comCacheDeEscalacoes,
  gravarResultadoDaPartida,
  jogarRodada,
  type EscalacaoDoClube,
} from "./servico-rodada";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";

async function preparar() {
  const banco = await criarBancoDeTeste();
  await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));
  const repositorios = criarRepositoriosDaTemporada(async () => banco);
  const escalacaoDoClube: EscalacaoDoClube = async (clubeId) =>
    montarEscalacao(await jogadorRepositorio.listarPorClube(clubeId, banco), "4-3-3", clubeId);

  const [serieA] = await iniciarTemporada(repositorios, 2027, 1);
  if (!serieA) throw new Error("Série A não criada.");
  return {
    repositorios,
    escalacaoDoClube,
    temporadaId: serieA.temporada.id,
    competicaoId: serieA.competicao.id,
  };
}

describe("jogarRodada", () => {
  it("joga a rodada 1: 10 partidas finalizadas, próxima rodada é a 2, temporada EM_ANDAMENTO", async () => {
    const { repositorios, escalacaoDoClube, temporadaId, competicaoId } = await preparar();

    const resumos = await jogarRodada(repositorios, escalacaoDoClube, temporadaId, 1);
    expect(resumos).toHaveLength(10);

    const partidas = await repositorios.partidas.listarDaRodada(temporadaId, 1);
    expect(partidas.every((p) => p.status === "FINALIZADA")).toBe(true);
    expect(await repositorios.partidas.proximaRodadaPendente(temporadaId)).toBe(2);
    expect((await repositorios.temporadas.buscar(competicaoId, 2027))?.status).toBe("EM_ANDAMENTO");
  });

  it("grava o mesmo resultado e os mesmos gols da simulação completa com a seed da partida", async () => {
    const { repositorios, escalacaoDoClube, temporadaId } = await preparar();
    await jogarRodada(repositorios, escalacaoDoClube, temporadaId, 1);

    const [primeira] = await repositorios.partidas.listarDaRodada(temporadaId, 1);
    if (!primeira) throw new Error("Rodada vazia.");
    const seed = sementeDaPartida(primeira.id);
    const escalacaoCasa = await escalacaoDoClube(primeira.mandanteId);
    const escalacaoFora = await escalacaoDoClube(primeira.visitanteId);
    const { escolherMentalidadeDaCPU, forcaMediaDoElenco } = await import("../engine/ia-tatica");
    const forcaCasa = forcaMediaDoElenco([...escalacaoCasa.titulares, ...escalacaoCasa.reservas]);
    const forcaFora = forcaMediaDoElenco([...escalacaoFora.titulares, ...escalacaoFora.reservas]);
    const completa = simularPartida(
      escalacaoCasa,
      escalacaoFora,
      seed,
      {},
      {},
      {
        CASA: { mentalidade: escolherMentalidadeDaCPU(forcaCasa, forcaFora), linhas: "normais" },
        FORA: { mentalidade: escolherMentalidadeDaCPU(forcaFora, forcaCasa), linhas: "normais" },
      },
      true,
    );

    expect(primeira).toMatchObject({
      golsMandante: completa.placar.casa,
      golsVisitante: completa.placar.fora,
      seed,
    });
    const eventos = await repositorios.partidas.listarEventos(primeira.id);
    const golsDoMandante = eventos.filter(
      (e) => e.tipo === "GOL" && e.clubeId === primeira.mandanteId,
    );
    expect(golsDoMandante).toHaveLength(completa.placar.casa);
  });

  it("com `exceto`, deixa a partida do clube agendada até o jogador gravar o resultado dela", async () => {
    const { repositorios, escalacaoDoClube, temporadaId } = await preparar();
    const [alvo] = await repositorios.partidas.listarDaRodada(temporadaId, 1);
    if (!alvo) throw new Error("Rodada vazia.");
    const opcoes = { exceto: alvo.mandanteId };

    expect(await jogarRodada(repositorios, escalacaoDoClube, temporadaId, 1, opcoes)).toHaveLength(
      9,
    );
    expect((await repositorios.partidas.buscarPorId(alvo.id))?.status).toBe("AGENDADA");
    expect(await repositorios.partidas.proximaRodadaPendente(temporadaId)).toBe(1);
    expect(await jogarRodada(repositorios, escalacaoDoClube, temporadaId, 1, opcoes)).toEqual([]);

    const seed = sementeDaPartida(alvo.id);
    const vista = simularPartida(
      await escalacaoDoClube(alvo.mandanteId),
      await escalacaoDoClube(alvo.visitanteId),
      seed,
    );
    await gravarResultadoDaPartida(repositorios, alvo, vista, seed);

    expect((await repositorios.partidas.buscarPorId(alvo.id))?.status).toBe("FINALIZADA");
    expect(await repositorios.partidas.proximaRodadaPendente(temporadaId)).toBe(2);
  });

  it("recusa jogar rodada fora de ordem ou já jogada", async () => {
    const { repositorios, escalacaoDoClube, temporadaId } = await preparar();
    await expect(jogarRodada(repositorios, escalacaoDoClube, temporadaId, 2)).rejects.toThrow();

    await jogarRodada(repositorios, escalacaoDoClube, temporadaId, 1);
    await expect(jogarRodada(repositorios, escalacaoDoClube, temporadaId, 1)).rejects.toThrow();
  });

  it("joga a temporada inteira da Série A: 380 jogos, classificação fechada e temporada ENCERRADA", async () => {
    const { repositorios, escalacaoDoClube, temporadaId, competicaoId } = await preparar();

    for (let rodada = 1; rodada <= 38; rodada++) {
      await jogarRodada(repositorios, escalacaoDoClube, temporadaId, rodada);
    }

    expect(await repositorios.partidas.proximaRodadaPendente(temporadaId)).toBeNull();
    expect((await repositorios.temporadas.buscar(competicaoId, 2027))?.status).toBe("ENCERRADA");

    const tabela = await classificacaoDaTemporada(
      repositorios.competicoes,
      repositorios.partidas,
      competicaoId,
      temporadaId,
    );
    expect(tabela).toHaveLength(20);
    expect(tabela.every((linha) => linha.jogos === 38)).toBe(true);

    const golsPorJogo = tabela.reduce((soma, linha) => soma + linha.golsPro, 0) / 380;
    console.log("Temporada da Série A no banco:", { golsPorJogo, campeao: tabela[0] });
    expect(golsPorJogo).toBeGreaterThan(1.8);
    expect(golsPorJogo).toBeLessThan(3.4);
  }, 120000);
});

describe("comCacheDeEscalacoes (8.7-1)", () => {
  it("chama a origem uma vez por clube e devolve a mesma escalação nas repetições", async () => {
    const { escalacaoDoClube } = await preparar();
    let chamadas = 0;
    const contada: EscalacaoDoClube = async (clubeId) => {
      chamadas += 1;
      return escalacaoDoClube(clubeId);
    };
    const comCache = comCacheDeEscalacoes(contada);

    const primeira = await comCache(1);
    const repetida = await comCache(1);
    await comCache(2);
    await comCache(1);

    expect(chamadas).toBe(2);
    expect(repetida).toBe(primeira);
  });

  it("rejeição da origem não fica cacheada: a próxima chamada tenta de novo", async () => {
    const { escalacaoDoClube } = await preparar();
    let chamadas = 0;
    const instavel: EscalacaoDoClube = async (clubeId) => {
      chamadas += 1;
      if (chamadas === 1) throw new Error("falha simulada");
      return escalacaoDoClube(clubeId);
    };
    const comCache = comCacheDeEscalacoes(instavel);

    await expect(comCache(1)).rejects.toThrow("falha simulada");
    await expect(comCache(1)).resolves.toBeTruthy();
    expect(chamadas).toBe(2);
  });
});
