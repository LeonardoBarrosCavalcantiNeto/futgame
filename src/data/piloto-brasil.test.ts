import { describe, expect, it } from "vitest";
import type { Pack } from "../core/pack/schema-pack";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import packBrasil from "../packs/pack-brasil.json";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackOrquestrado } from "./orquestrador-de-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { avancar, partidaPendenteEmQualquerCompeticao } from "./servico-avanco";
import { abrirTemporadas } from "./servico-carreira";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import { criarRepositoriosDaTemporada } from "./servico-temporada";
import { virarTemporada } from "./servico-virada";

describe("piloto brasileiro ponta a ponta (8.8-4)", () => {
  it("importa em slot limpo, abre A/B/C/D+copa, avança o ano, vira e recarrega 2028 sem duplicar", async () => {
    const banco = await criarBancoDeTeste();
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    const relatorio = await importarPackOrquestrado(banco, packBrasil as unknown as Pack);
    expect(relatorio).toBeTruthy();

    const temporadas = await abrirTemporadas(repositorios, "2027-01-01", 42);
    expect(temporadas.map((t) => t.competicao.nome)).toEqual([
      "Série A",
      "Série B",
      "Série C",
      "Série D",
    ]);
    const copaComp = (await repositorios.competicoes.listar()).find(
      (c) => c.nome === "Copa do Brasil",
    )!;
    const temporadaCopa = await repositorios.temporadas.buscar(copaComp.id, 2027);
    expect(temporadaCopa).not.toBeNull();

    // Participações da abertura: 164 de liga + 164 da copa nacional declarada
    // no pack (todas as divisões participam; a Série A entra só na chave de 32).
    const participacoesAbertura = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM participacoes",
    );
    expect(participacoesAbertura[0]?.total).toBe(164 + 164);

    const escalacaoDoClube: EscalacaoDoClube = async (clubeId) =>
      montarEscalacao(await jogadorRepositorio.listarPorClube(clubeId, banco), "4-3-3", clubeId);
    const serieA = temporadas.find((t) => t.competicao.nome === "Série A")!;
    const [clubeDoTreinador] = await repositorios.competicoes.listarIdsDosClubes(
      serieA.competicao.id,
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
    for (let passo = 0; passo < 300; passo++) {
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

    // Ano jogado: contagens por competição (D: 480 grupos + 126 mata + 4 playoff = 610).
    const esperado: Record<string, number> = {
      "Série A": 380,
      "Série B": 380,
      "Série C": 388,
      "Série D": 610,
    };
    for (const entrada of temporadas) {
      const partidas = await repositorios.partidas.listarDaTemporada(entrada.temporada.id);
      expect(partidas).toHaveLength(esperado[entrada.competicao.nome]);
      expect(
        partidas.filter((p) => p.status === "AGENDADA").map((p) => [p.rodada, p.data]),
        `partidas agendadas restantes em ${entrada.competicao.nome}`,
      ).toEqual([]);
    }
    const partidasCopa = await repositorios.partidas.listarDaTemporada(temporadaCopa!.id);
    expect(partidasCopa.length).toBeGreaterThan(0);
    expect(
      partidasCopa
        .filter((p) => p.mandanteId !== p.visitanteId)
        .every((p) => p.status === "FINALIZADA"),
    ).toBe(true);
    // Copa nacional (164): preliminares B/C/D (72+36+18+6) + chave de 32 da
    // Série A em ida e volta até a final única (32+16+8+4+1) = 193 jogos reais.
    const reaisCopa = partidasCopa.filter((p) => p.mandanteId !== p.visitanteId);
    expect(reaisCopa).toHaveLength(193);
    // Série A só aparece da rodada 5 (chave de 32) em diante — nunca nas preliminares.
    const idsSerieA = new Set(
      await repositorios.competicoes.listarIdsDosClubes(serieA.competicao.id),
    );
    expect(
      reaisCopa
        .filter((p) => idsSerieA.has(p.mandanteId) || idsSerieA.has(p.visitanteId))
        .every((p) => p.rodada >= 5),
    ).toBe(true);
    expect(
      reaisCopa.some(
        (p) => p.rodada === 5 && (idsSerieA.has(p.mandanteId) || idsSerieA.has(p.visitanteId)),
      ),
    ).toBe(true);

    const virada = await virarTemporada(
      repositorios,
      repositorios.obterBanco,
      temporadas,
      "2027-12-31",
      42,
    );
    expect(virada.anoNovo).toBe(2028);
    const nomePorId = new Map(temporadas.map((t) => [t.competicao.id, t.competicao.nome]));
    const contagem = (origem: string, destino: string) =>
      virada.movimentacoes.filter(
        (m) => nomePorId.get(m.origemId) === origem && nomePorId.get(m.destinoId) === destino,
      ).length;
    expect(contagem("Série A", "Série B")).toBe(4);
    expect(contagem("Série B", "Série A")).toBe(4);
    expect(contagem("Série B", "Série C")).toBe(4);
    expect(contagem("Série C", "Série B")).toBe(4);
    expect(contagem("Série C", "Série D")).toBe(6);
    expect(contagem("Série D", "Série C")).toBe(6);

    // Títulos de 2027: 4 ligas + copa.
    const titulos = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM titulos",
    );
    expect(titulos[0]?.total).toBe(5);

    // Salvar/carregar coerente: recarregar 2028 (reabrir) não duplica nada.
    const participacoesAntes = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM participacoes",
    );
    const recarregadas = await abrirTemporadas(repositorios, "2028-01-01", 7);
    expect(recarregadas.map((t) => t.competicao.nome)).toEqual([
      "Série A",
      "Série B",
      "Série C",
      "Série D",
    ]);
    expect(recarregadas.every((t) => t.temporada.ano === 2028)).toBe(true);
    const participacoesDepois = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM participacoes",
    );
    expect(participacoesDepois[0]?.total).toBe(participacoesAntes[0]?.total);
    const partidasD2027 = await repositorios.partidas.listarDaTemporada(
      temporadas.find((t) => t.competicao.nome === "Série D")!.temporada.id,
    );
    expect(partidasD2027).toHaveLength(610);
  }, 600000);
});
