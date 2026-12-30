import { describe, expect, it } from "vitest";
import { gerarPackDesenvolvimento } from "../core/pack/gerar-pack";
import type { Pack } from "../core/pack/schema-pack";
import type { Partida } from "../core/modelos/partida";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { criarBancoDeTeste } from "./banco-de-teste";
import { classificacaoDaTemporada } from "./classificacao-da-temporada";
import { importarPackNoBanco } from "./importador-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import {
  avancar,
  carregarTemporadas,
  partidaPendenteEmQualquerCompeticao,
  partidaPendenteDoTreinador,
} from "./servico-avanco";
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

  it("na rodada 1, joga as ligas e os estaduais menos a partida do clube do jogador", async () => {
    const { repositorios, escalacaoDoClube, temporadas, clubeId } = await preparar();
    const janela = await avancar(repositorios, escalacaoDoClube, temporadas, clubeId, DATA_INICIAL);
    const avanco = await avancar(repositorios, escalacaoDoClube, temporadas, clubeId, janela.data);

    expect(avanco.data).toBe("2027-04-04");
    expect(avanco.evento).toMatchObject({ tipo: "RODADA", rodada: 1 });
    // Ligas (20 clubes: 9 resumos sem a partida do treinador) + estaduais
    // (10 clubes: 5 resumos cada, o clube do treinador está num deles).
    expect(avanco.rodadas.map((r) => [r.competicao.nome, r.resumos.length])).toEqual([
      ["Série A", 9],
      ["Série B", 10],
      ["Estadual Leste", 4],
      ["Estadual Oeste", 5],
      ["Estadual Norte", 5],
      ["Estadual Sul", 5],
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
    // O treinador também joga estadual na mesma data (9.40b): limpa as demais.
    for (;;) {
      const pendente = await partidaPendenteEmQualquerCompeticao(
        repositorios,
        clubeId,
        rodada1.data,
      );
      if (!pendente) break;
      await jogarPartidaDoTreinador(pendente);
    }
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

  it("partida de copa vencida bloqueia o avanço mesmo sem rodada de liga vencida", async () => {
    const { repositorios, escalacaoDoClube, temporadas, clubeId } = await preparar();

    // Copa do ano com uma partida do clube já vencida e agendada (data passada).
    // O pack de desenvolvimento não traz COPA: cria a competição direto no banco.
    const banco = await repositorios.obterBanco();
    await banco.execute("INSERT INTO competicoes (nome, tipo, nivel) VALUES ($1, $2, $3)", [
      "Copa Teste",
      "COPA",
      null,
    ]);
    const copaId = (await repositorios.competicoes.buscarPorNome("Copa Teste"))!.id;
    const temporadaCopa = await repositorios.temporadas.criar(copaId, 2027);
    const adversario = (
      await repositorios.competicoes.listarIdsDosClubes(temporadas[0]!.competicao.id)
    ).find((id) => id !== clubeId)!;
    await repositorios.partidas.inserirCalendario(temporadaCopa.id, [
      {
        rodada: 1,
        data: "2027-01-15",
        mandanteId: clubeId,
        visitanteId: adversario,
      },
    ]);

    // A versão só-ligas não enxerga a copa; a multi-competição enxerga e bloqueia.
    expect(
      await partidaPendenteDoTreinador(repositorios, temporadas, clubeId, DATA_INICIAL),
    ).toBeNull();
    const pendencia = await partidaPendenteEmQualquerCompeticao(
      repositorios,
      clubeId,
      "2027-02-01",
    );
    expect(pendencia?.temporadaId).toBe(temporadaCopa.id);
    await expect(
      avancar(repositorios, escalacaoDoClube, temporadas, clubeId, "2027-02-01"),
    ).rejects.toThrow(/partida do seu clube/);
  });

  it("percorre a temporada inteira: 42 avanços, turno e returno em todas as competições", async () => {
    const { repositorios, escalacaoDoClube, temporadas, clubeId, jogarPartidaDoTreinador } =
      await preparar();

    /** Joga TODAS as pendências do treinador até a data (liga + estadual). */
    const jogarPendencias = async (data: string) => {
      for (;;) {
        const pendente = await partidaPendenteEmQualquerCompeticao(repositorios, clubeId, data);
        if (!pendente) return;
        await jogarPartidaDoTreinador(pendente);
      }
    };

    let data = DATA_INICIAL;
    let passos = 0;
    let rodadasJogadas = 0;
    for (;;) {
      await jogarPendencias(data);
      let avanco;
      try {
        avanco = await avancar(repositorios, escalacaoDoClube, temporadas, clubeId, data);
      } catch {
        break;
      }
      passos += 1;
      data = avanco.data;
      if (avanco.evento.tipo === "RODADA") rodadasJogadas += 1;
      await jogarPendencias(data);
    }

    expect(passos).toBe(42);
    // O clube do treinador disputa liga (38) E estadual (18).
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
      expect(tabela.every((linha) => linha.jogos === (competicao.tipo === "LIGA" ? 38 : 18))).toBe(
        true,
      );
    }
  }, 180000);

  it("orçamento de leituras de elenco do ano inteiro (8.7-1): cache por passo, sem reler por partida", async () => {
    const { repositorios, escalacaoDoClube, temporadas, clubeId, jogarPartidaDoTreinador } =
      await preparar();
    let leituras = 0;
    const contada: EscalacaoDoClube = async (id) => {
      leituras += 1;
      return escalacaoDoClube(id);
    };

    let data = DATA_INICIAL;
    let passos = 0;
    for (;;) {
      for (;;) {
        const pendente = await partidaPendenteEmQualquerCompeticao(repositorios, clubeId, data);
        if (!pendente) break;
        await jogarPartidaDoTreinador(pendente);
      }
      let avanco;
      try {
        avanco = await avancar(repositorios, contada, temporadas, clubeId, data);
      } catch {
        break;
      }
      passos += 1;
      data = avanco.data;
      for (;;) {
        const pendente = await partidaPendenteEmQualquerCompeticao(repositorios, clubeId, data);
        if (!pendente) break;
        await jogarPartidaDoTreinador(pendente);
      }
    }
    // O orçamento só vale se o ano foi de fato percorrido até o fim.
    expect(passos).toBeGreaterThan(0);
    expect(data).toBe("2027-12-31");

    // Baseline medida com as 4 estaduais (9.40b): por passo, cada clube é lido
    // uma vez (cache), teto 1.800. O teto trava regressão (ex.: voltar a ler
    // por partida nas pernas da copa estouraria aqui via
    // servico-copa-generica.test, e reler por partida da liga dobraria isto).
    console.log("Leituras de elenco no avanço do ano (2 ligas):", leituras);
    expect(leituras).toBeLessThanOrEqual(1800);
  }, 180000);

  it("união dos calendários: divisão menor acabando não órfã a maior (9.36)", async () => {
    const banco = await criarBancoDeTeste();
    const repositorios = criarRepositoriosDaTemporada(async () => banco);

    function elenco(nomeClube: string) {
      const gol = (i: number) => ({
        nome: `${nomeClube} GOL ${i}`,
        dataNascimento: "2000-01-01",
        nacionalidade: "Brasil",
        posicao: "GOL",
        pe: "D" as const,
        potencial: 70,
        atributos: {
          elasticidade: 70,
          manejo: 70,
          chute: 70,
          reflexos: 70,
          velocidadeGol: 70,
          posicionamento: 70,
        },
      });
      const linha = (i: number) => ({
        nome: `${nomeClube} Linha ${i}`,
        dataNascimento: "2000-01-01",
        nacionalidade: "Brasil",
        posicao: "ATA",
        pe: "D" as const,
        potencial: 70,
        atributos: {
          ritmo: 70,
          finalizacao: 70,
          passe: 70,
          drible: 70,
          defesa: 70,
          fisico: 70,
        },
      });
      return [gol(1), gol(2), ...Array.from({ length: 16 }, (_, i) => linha(i + 1))];
    }

    function clube(nome: string, competicao: string) {
      return {
        nome,
        sigla: nome.slice(0, 3).toUpperCase(),
        corPrimaria: "#ff0000",
        corSecundaria: "#ffffff",
        reputacao: 60,
        competicao,
        jogadores: elenco(nome),
      };
    }

    const nomes = (prefixo: string, quantidade: number) =>
      Array.from({ length: quantidade }, (_, i) => `${prefixo} ${String.fromCharCode(65 + i)} FC`);
    const pack = {
      formato: 1,
      nome: "Pack Divisões Diferentes",
      competicoes: [
        { nome: "Liga Menor", tipo: "LIGA", nivel: 1 },
        { nome: "Liga Maior", tipo: "LIGA", nivel: 2 },
      ],
      clubes: [
        ...nomes("Menor", 6).map((n) => clube(n, "Liga Menor")),
        ...nomes("Maior", 8).map((n) => clube(n, "Liga Maior")),
      ],
    } as unknown as Pack;
    await importarPackNoBanco(banco, pack);

    const escalacaoDoClube: EscalacaoDoClube = async (clubeId) =>
      montarEscalacao(await jogadorRepositorio.listarPorClube(clubeId, banco), "4-3-3", clubeId);
    const temporadas = await iniciarTemporada(repositorios, 2027, 1);
    const menor = temporadas.find((t) => t.competicao.nome === "Liga Menor")!;
    const maior = temporadas.find((t) => t.competicao.nome === "Liga Maior")!;
    const [clubeId] = await repositorios.competicoes.listarIdsDosClubes(maior.competicao.id);

    // Liga menor: 6 clubes = 10 rodadas; liga maior: 8 clubes = 14 rodadas.
    expect(menor.calendario.datasDasRodadas).toHaveLength(10);
    expect(maior.calendario.datasDasRodadas).toHaveLength(14);

    let data = DATA_INICIAL;
    let eventoFim: string | null = null;
    for (let passo = 0; passo < 400; passo++) {
      for (;;) {
        const pendente = await partidaPendenteEmQualquerCompeticao(repositorios, clubeId!, data);
        if (!pendente) break;
        const seed = sementeDaPartida(pendente.id);
        await gravarResultadoDaPartida(
          repositorios,
          pendente,
          simularPartida(
            await escalacaoDoClube(pendente.mandanteId),
            await escalacaoDoClube(pendente.visitanteId),
            seed,
          ),
          seed,
        );
      }
      let avanco;
      try {
        avanco = await avancar(repositorios, escalacaoDoClube, temporadas, clubeId!, data);
      } catch (e) {
        if (e instanceof Error && /acabou/.test(e.message)) break;
        throw e;
      }
      data = avanco.data;
      if (avanco.evento.tipo === "FIM_TEMPORADA") {
        eventoFim = avanco.data;
        break;
      }
    }

    // O FIM só chega depois de TODAS as rodadas da liga maior: 56 jogos dela
    // e 30 da menor, nenhum agendado — o driver antigo (calendário da liga
    // principal) deixava as rodadas 11–14 da maior órfãs.
    expect(eventoFim).toBe("2027-12-31");
    const partidasMaior = await repositorios.partidas.listarDaTemporada(maior.temporada.id);
    expect(partidasMaior).toHaveLength(56);
    const partidasMenor = await repositorios.partidas.listarDaTemporada(menor.temporada.id);
    expect(partidasMenor).toHaveLength(30);
    const agendadas = [...partidasMaior, ...partidasMenor].filter((p) => p.status === "AGENDADA");
    expect(agendadas).toEqual([]);
  });
});
