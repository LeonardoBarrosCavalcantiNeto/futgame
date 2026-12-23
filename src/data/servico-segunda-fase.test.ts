import { describe, expect, it } from "vitest";
import { classificacaoDoGrupo } from "../core/competicoes/grupos";
import { gerarPackDePais, type MoldePais } from "../core/pack/molde-competicao";
import type { DadosClube } from "../core/pack/gerar-pack";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { avancar, partidaPendenteEmQualquerCompeticao } from "./servico-avanco";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import { classificacaoDaTemporada } from "./classificacao-da-temporada";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";
import { virarTemporada } from "./servico-virada";
import { montarDetalheLiga } from "../ui/competicoes/montar-detalhe";

const MOLDE: MoldePais = {
  id: "ligaduasfases",
  nomeDoPack: "Liga Duas Fases",
  divisoes: [
    {
      nome: "Liga Duas Fases",
      clubes: 12,
      formato: "grupos-duas-fases",
      grupos: 2,
      classificadosPorGrupo: 2,
      reputacaoTopo: 80,
      reputacaoBase: 60,
      sobem: 0,
      descem: 0,
    },
  ],
  clubesPorDivisao: [
    Array.from({ length: 12 }, (_, i) => [
      `Clube F ${i + 1}`,
      `F${i + 1}`.padStart(3, "0").slice(0, 4),
      "#3366cc",
      "#ffffff",
    ]) as DadosClube[],
  ],
};

describe("segunda fase de grupos pelo avanço (8.8-2)", () => {
  it("gera os quadrangulares dos melhores de cada grupo ao fechar a fase 1", async () => {
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, gerarPackDePais(MOLDE, 5));
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    const escalacaoDoClube: EscalacaoDoClube = async (clubeId) =>
      montarEscalacao(await jogadorRepositorio.listarPorClube(clubeId, banco), "4-3-3", clubeId);
    const temporadas = await iniciarTemporada(repositorios, 2027, 42);
    const entrada = temporadas[0]!;
    const temporadaId = entrada.temporada.id;
    const [clubeDoTreinador] = await repositorios.competicoes.listarIdsDosClubes(
      entrada.competicao.id,
    );

    // Abertura: só a fase 1 (2 grupos de 6 em ida e volta = 10 rodadas, 60 jogos);
    // o calendário reserva as 2 rodadas da segunda fase (12 no total).
    expect(entrada.calendario.datasDasRodadas).toHaveLength(12);
    const naAbertura = await repositorios.partidas.listarDaTemporada(temporadaId);
    expect(naAbertura).toHaveLength(60);
    expect(naAbertura.every((p) => p.rodada <= 10)).toBe(true);

    const jogarPendente = async (data: string) => {
      for (;;) {
        const pendente = await partidaPendenteEmQualquerCompeticao(
          repositorios,
          clubeDoTreinador!,
          data,
        );
        if (!pendente) return;
        const seed = sementeDaPartida(pendente.id);
        const resultado = simularPartida(
          await escalacaoDoClube(pendente.mandanteId),
          await escalacaoDoClube(pendente.visitanteId),
          seed,
        );
        await gravarResultadoDaPartida(repositorios, pendente, resultado, seed);
      }
    };
    let data = "2027-01-01";
    for (let passo = 0; passo < 100; passo++) {
      await jogarPendente(data);
      let avanco;
      try {
        avanco = await avancar(repositorios, escalacaoDoClube, temporadas, clubeDoTreinador!, data);
      } catch (e) {
        if (e instanceof Error && /acabou/.test(e.message)) break;
        if (e instanceof Error && /Jogue a partida/.test(e.message)) continue;
        throw e;
      }
      data = avanco.data;
      await jogarPendente(data);
      if (avanco.evento.tipo === "FIM_TEMPORADA") break;
    }

    const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
    // Segunda fase: rodadas 11–12, 2 grupos de 2 (ida e volta) = 4 jogos.
    const daSegunda = partidas.filter((p) => p.rodada > 10);
    expect(daSegunda).toHaveLength(4);
    expect(daSegunda.every((p) => p.status === "FINALIZADA")).toBe(true);
    expect(partidas).toHaveLength(64);

    // Cada grupo da segunda fase tem exatamente os 2 melhores do seu grupo da fase 1.
    const resultadosFase1 = partidas
      .filter((p) => p.rodada <= 10)
      .map((p) => ({
        casa: p.mandanteId,
        fora: p.visitanteId,
        golsCasa: p.golsMandante ?? 0,
        golsFora: p.golsVisitante ?? 0,
      }));
    const grupos1 = await repositorios.participacoes.listarGruposDaEtapa(
      temporadaId,
      `regular@${temporadaId}`,
    );
    const grupos2 = await repositorios.participacoes.listarGruposDaEtapa(
      temporadaId,
      `segunda-fase@${temporadaId}`,
    );
    expect(grupos1).toHaveLength(2);
    expect(grupos2).toHaveLength(2);
    for (const [indice, grupo1] of grupos1.entries()) {
      const melhores = classificacaoDoGrupo(grupo1.clubes, resultadosFase1)
        .slice(0, 2)
        .map((l) => l.clubeId)
        .sort((a, b) => a - b);
      expect([...grupos2[indice]!.clubes].sort((a, b) => a - b)).toEqual(melhores);
    }
  });

  it("virada promove os primeiros de cada grupo da segunda fase e rebaixa o fundo da fase 1", async () => {
    const molde3: MoldePais = {
      id: "tresdivisoes",
      nomeDoPack: "Três Divisões",
      divisoes: [
        {
          nome: "Liga Alta",
          clubes: 8,
          formato: "turno-returno",
          reputacaoTopo: 80,
          reputacaoBase: 70,
          sobem: 0,
          descem: 2,
        },
        {
          nome: "Liga Duas Fases",
          clubes: 12,
          formato: "grupos-duas-fases",
          grupos: 2,
          classificadosPorGrupo: 2,
          reputacaoTopo: 74,
          reputacaoBase: 64,
          sobem: 2,
          descem: 2,
        },
        {
          nome: "Liga Baixa",
          clubes: 8,
          formato: "turno-returno",
          reputacaoTopo: 60,
          reputacaoBase: 50,
          sobem: 2,
          descem: 0,
        },
      ],
      clubesPorDivisao: [
        Array.from({ length: 8 }, (_, i) => [
          `Clube A ${i + 1}`,
          `A${i + 1}`.padStart(3, "0").slice(0, 4),
          "#111111",
          "#ffffff",
        ]) as DadosClube[],
        Array.from({ length: 12 }, (_, i) => [
          `Clube M ${i + 1}`,
          `M${i + 1}`.padStart(3, "0").slice(0, 4),
          "#3366cc",
          "#ffffff",
        ]) as DadosClube[],
        Array.from({ length: 8 }, (_, i) => [
          `Clube B ${i + 1}`,
          `B${i + 1}`.padStart(3, "0").slice(0, 4),
          "#cccccc",
          "#111111",
        ]) as DadosClube[],
      ],
    };
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, gerarPackDePais(molde3, 5));
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    const escalacaoDoClube: EscalacaoDoClube = async (clubeId) =>
      montarEscalacao(await jogadorRepositorio.listarPorClube(clubeId, banco), "4-3-3", clubeId);
    const temporadas = await iniciarTemporada(repositorios, 2027, 42);
    const [clubeDoTreinador] = await repositorios.competicoes.listarIdsDosClubes(
      temporadas[0]!.competicao.id,
    );

    const jogarPendente = async (data: string) => {
      for (;;) {
        const pendente = await partidaPendenteEmQualquerCompeticao(
          repositorios,
          clubeDoTreinador!,
          data,
        );
        if (!pendente) return;
        const seed = sementeDaPartida(pendente.id);
        const resultado = simularPartida(
          await escalacaoDoClube(pendente.mandanteId),
          await escalacaoDoClube(pendente.visitanteId),
          seed,
        );
        await gravarResultadoDaPartida(repositorios, pendente, resultado, seed);
      }
    };
    let data = "2027-01-01";
    for (let passo = 0; passo < 100; passo++) {
      await jogarPendente(data);
      let avanco;
      try {
        avanco = await avancar(repositorios, escalacaoDoClube, temporadas, clubeDoTreinador!, data);
      } catch (e) {
        if (e instanceof Error && /acabou/.test(e.message)) break;
        if (e instanceof Error && /Jogue a partida/.test(e.message)) continue;
        throw e;
      }
      data = avanco.data;
      await jogarPendente(data);
      if (avanco.evento.tipo === "FIM_TEMPORADA") break;
    }

    const meio = temporadas.find((t) => t.competicao.nome === "Liga Duas Fases")!;
    const temporadaId = meio.temporada.id;
    const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);

    // Tela: grupos das duas fases separados, jogos só da própria fase.
    const nomes = new Map(
      (await banco.select<{ id: number; nome: string }[]>("SELECT id, nome FROM clubes")).map(
        (c) => [c.id, c.nome],
      ),
    );
    const detalhe = await montarDetalheLiga(repositorios, meio.competicao, meio.temporada, nomes);
    expect(detalhe.grupos?.map((g) => g.jogos)).toEqual([30, 30, 2, 2]);

    // Esperado independente: 1º de cada grupo da segunda fase sobe; fundo da fase 1 desce.
    const resultados2 = partidas
      .filter((p) => p.rodada > 10)
      .map((p) => ({
        casa: p.mandanteId,
        fora: p.visitanteId,
        golsCasa: p.golsMandante ?? 0,
        golsFora: p.golsVisitante ?? 0,
      }));
    const grupos2 = await repositorios.participacoes.listarGruposDaEtapa(
      temporadaId,
      `segunda-fase@${temporadaId}`,
    );
    const promovidosEsperados = grupos2.flatMap((g) =>
      classificacaoDoGrupo(g.clubes, resultados2)
        .slice(0, 1)
        .map((l) => l.clubeId),
    );
    const tabelaFase1 = await classificacaoDaTemporada(
      repositorios.competicoes,
      repositorios.partidas,
      meio.competicao.id,
      temporadaId,
      10,
      repositorios.participacoes,
    );
    const rebaixadosEsperados = tabelaFase1.slice(-2).map((l) => l.clubeId);

    const virada = await virarTemporada(
      repositorios,
      repositorios.obterBanco,
      temporadas,
      "2027-12-31",
      42,
    );
    const alta = temporadas.find((t) => t.competicao.nome === "Liga Alta")!;
    const baixa = temporadas.find((t) => t.competicao.nome === "Liga Baixa")!;
    const daMeio = virada.movimentacoes.filter((m) => m.origemId === meio.competicao.id);
    expect(
      new Set(daMeio.filter((m) => m.destinoId === alta.competicao.id).map((m) => m.clubeId)),
    ).toEqual(new Set(promovidosEsperados));
    expect(
      new Set(daMeio.filter((m) => m.destinoId === baixa.competicao.id).map((m) => m.clubeId)),
    ).toEqual(new Set(rebaixadosEsperados));
  }, 180000);
});
