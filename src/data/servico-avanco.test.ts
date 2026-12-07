import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import type { Partida } from "../core/modelos/partida";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { criarBancoDeTeste } from "./banco-de-teste";
import { classificacaoDaTemporada } from "./classificacao-da-temporada";
import { importarPackNoBanco } from "./importador-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { avancar, carregarTemporadas, partidaPendenteDoTreinador } from "./servico-avanco";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";

const DATA_INICIAL = "2027-01-01";

async function preparar() {
  const banco = await criarBancoDeTeste();
  await importarPackNoBanco(banco, gerarPackDesenvolvimento(1));
  const repositorios = criarRepositoriosDaTemporada(async () => banco);
  const escalacaoDoClube: EscalacaoDoClube = async (clubeId) =>
    montarEscalacao(await jogadorRepositorio.listarPorClube(clubeId, banco), "4-3-3", clubeId);

  const temporadas = await iniciarTemporada(repositorios, 2027, 1);
  const serieA = temporadas[0];
  if (!serieA) throw new Error("Série A não criada.");
  const [clubeId] = await repositorios.competicoes.listarIdsDosClubes(serieA.competicao.id);
  if (clubeId === undefined) throw new Error("Série A sem clubes.");

  /** Joga em 2D (aqui, só simula com a seed da partida) e grava o resultado, como a tela fará. */
  async function jogarPartidaDoTreinador(partida: Partida): Promise<void> {
    const seed = sementeDaPartida(partida.id);
    const resultado = simularPartida(
      await escalacaoDoClube(partida.mandanteId),
      await escalacaoDoClube(partida.visitanteId),
      seed,
    );
    await gravarResultadoDaPartida(repositorios, partida, resultado, seed);
  }

  return { repositorios, escalacaoDoClube, temporadas, clubeId, jogarPartidaDoTreinador };
}

describe("carregarTemporadas", () => {
  it("recarrega as temporadas e os calendários criados, e recusa um ano sem temporada", async () => {
    const { repositorios, temporadas } = await preparar();
    const carregadas = await carregarTemporadas(repositorios, 2027);

    expect(carregadas.map((c) => c.temporada.id)).toEqual(temporadas.map((t) => t.temporada.id));
    expect(carregadas[0]?.calendario.datasDasRodadas).toEqual(
      temporadas[0]?.calendario.datasDasRodadas,
    );
    await expect(carregarTemporadas(repositorios, 2028)).rejects.toThrow();
  });
});

describe("avancar", () => {
  it("de 1/jan vai para o fechamento da janela, sem jogar nada", async () => {
    const { repositorios, escalacaoDoClube, temporadas, clubeId } = await preparar();
    const avanco = await avancar(repositorios, escalacaoDoClube, temporadas, clubeId, DATA_INICIAL);

    expect(avanco.data).toBe("2027-03-31");
    expect(avanco.evento.tipo).toBe("JANELA_FECHA");
    expect(avanco.rodadas).toEqual([]);
    expect(avanco.partidaDoTreinador).toBeNull();
  });

  it("na rodada 1, joga as duas ligas menos a partida do clube do jogador", async () => {
    const { repositorios, escalacaoDoClube, temporadas, clubeId } = await preparar();
    const janela = await avancar(repositorios, escalacaoDoClube, temporadas, clubeId, DATA_INICIAL);
    const avanco = await avancar(repositorios, escalacaoDoClube, temporadas, clubeId, janela.data);

    expect(avanco.data).toBe("2027-04-04");
    expect(avanco.evento).toMatchObject({ tipo: "RODADA", rodada: 1 });
    expect(avanco.rodadas.map((r) => [r.competicao.nome, r.resumos.length])).toEqual([
      ["Série A", 9],
      ["Série B", 10],
    ]);
    expect(avanco.partidaDoTreinador).toMatchObject({ rodada: 1, status: "AGENDADA" });
    const partida = avanco.partidaDoTreinador;
    expect(partida?.mandanteId === clubeId || partida?.visitanteId === clubeId).toBe(true);
  });

  it("não avança enquanto a partida do clube não for jogada, e segue depois dela", async () => {
    const { repositorios, escalacaoDoClube, temporadas, clubeId, jogarPartidaDoTreinador } =
      await preparar();
    const janela = await avancar(repositorios, escalacaoDoClube, temporadas, clubeId, DATA_INICIAL);
    const rodada1 = await avancar(repositorios, escalacaoDoClube, temporadas, clubeId, janela.data);
    if (!rodada1.partidaDoTreinador) throw new Error("Sem partida do treinador.");

    expect(
      await partidaPendenteDoTreinador(repositorios, temporadas, clubeId, rodada1.data),
    ).not.toBeNull();
    await expect(
      avancar(repositorios, escalacaoDoClube, temporadas, clubeId, rodada1.data),
    ).rejects.toThrow();

    await jogarPartidaDoTreinador(rodada1.partidaDoTreinador);
    const rodada2 = await avancar(
      repositorios,
      escalacaoDoClube,
      temporadas,
      clubeId,
      rodada1.data,
    );
    expect(rodada2.data).toBe("2027-04-11");
    expect(rodada2.evento).toMatchObject({ tipo: "RODADA", rodada: 2 });
  });

  it("percorre a temporada inteira: 42 avanços, 380 jogos por liga, temporadas encerradas", async () => {
    const { repositorios, escalacaoDoClube, temporadas, clubeId, jogarPartidaDoTreinador } =
      await preparar();

    let data = DATA_INICIAL;
    let passos = 0;
    let rodadasJogadas = 0;
    for (;;) {
      let avanco;
      try {
        avanco = await avancar(repositorios, escalacaoDoClube, temporadas, clubeId, data);
      } catch {
        break;
      }
      passos += 1;
      data = avanco.data;
      if (avanco.partidaDoTreinador) {
        rodadasJogadas += 1;
        await jogarPartidaDoTreinador(avanco.partidaDoTreinador);
      }
    }

    expect(passos).toBe(42);
    expect(rodadasJogadas).toBe(38);
    expect(data).toBe("2027-12-31");

    for (const { competicao, temporada } of temporadas) {
      expect((await repositorios.temporadas.buscar(competicao.id, 2027))?.status).toBe("ENCERRADA");
      const tabela = await classificacaoDaTemporada(
        repositorios.competicoes,
        repositorios.partidas,
        competicao.id,
        temporada.id,
      );
      expect(tabela.every((linha) => linha.jogos === 38)).toBe(true);
    }
  }, 180000);
});
