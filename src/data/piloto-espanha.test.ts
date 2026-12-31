import { describe, expect, it } from "vitest";
import type { Pack } from "../core/pack/schema-pack";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import packEspanha from "../packs/pack-espanha-piloto.json";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackOrquestrado } from "./orquestrador-de-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { avancar, partidaPendenteEmQualquerCompeticao } from "./servico-avanco";
import { abrirTemporadas } from "./servico-carreira";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import { criarRepositoriosDaTemporada } from "./servico-temporada";
import { virarTemporada } from "./servico-virada";

/**
 * Terceiro país do fluxo assistido (9.31): La Liga gerada das fontes reais
 * (football.json 2025-26/es.1 + clubs es.clubs.txt, CC0) pelo mesmo script
 * dos pilotos inglês/austríaco — 20 clubes em turno e returno (380 jogos),
 * elencos procedurais `origem: "gerado"`. A fonte traz 1 slug duplicado fora
 * da primeira divisão (`extremadura`); nenhum participante ficou de fora.
 * Segunda divisão ✅ (9.56): LaLiga2 (22 clubes, 42 rodadas Ago–Mai) do
 * es.2.json — FC Andorra vem do arquivo OF europe/andorra (padrão Mônaco),
 * Real Sociedad B do satélite `ii)` do cadastro espanhol, e o AD Ceuta FC
 * de complemento local mínimo (sem entrada no OF clubs — ver script).
 * Modelo europeu (9.52): o pack declara `modelo: "europeia"` — temporada
 * 2027-08-01 → 2028-05-31, virada reabrindo em 2028-08-01.
 */
describe("piloto Espanha ponta a ponta (9.31)", () => {
  it("importa os 42 clubes com estádios, joga 842 partidas, vira 3↑/3↓ e recarrega sem duplicar", async () => {
    const banco = await criarBancoDeTeste();
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    const relatorio = await importarPackOrquestrado(banco, packEspanha as unknown as Pack);
    expect(relatorio.clubes).toBe(42);
    expect(relatorio.jogadores).toBe(840);

    const bernabeu = await banco.select<{ nome: string; cidade: string | null }[]>(
      `SELECT e.nome, c.cidade FROM clubes c JOIN estadios e ON e.id = c.estadio_id
       WHERE c.nome = 'Real Madrid'`,
    );
    expect(bernabeu[0]).toEqual({ nome: "Estadio Santiago Bernabéu", cidade: "Madrid" });

    const temporadas = await abrirTemporadas(repositorios, "2027-08-01", 42);
    expect(temporadas.map((t) => t.competicao.nome).sort()).toEqual(["La Liga", "LaLiga2"]);
    expect(temporadas[0]?.competicao.modelo).toBe("europeia");
    expect(temporadas[0]?.calendario.inicio).toBe("2027-08-01");
    expect(temporadas[0]?.calendario.fim).toBe("2028-05-31");
    expect(temporadas[0]?.calendario.datasDasRodadas[0]).toBe("2027-08-14");
    const participacoes = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM participacoes",
    );
    expect(participacoes[0]?.total).toBe(42);

    const escalacaoDoClube: EscalacaoDoClube = async (clubeId) =>
      montarEscalacao(await jogadorRepositorio.listarPorClube(clubeId, banco), "4-3-3", clubeId);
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

    let data = "2027-08-01";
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

    const partidas = (
      await Promise.all(
        temporadas.map((t) => repositorios.partidas.listarDaTemporada(t.temporada.id)),
      )
    ).flat();
    // 380 da La Liga + 462 da LaLiga2 (22 clubes, 42 rodadas).
    expect(partidas).toHaveLength(842);
    expect(partidas.filter((p) => p.status === "AGENDADA")).toEqual([]);

    expect(partidas[0]?.data.startsWith("2027-08")).toBe(true);
    expect(partidas.every((p) => p.data <= "2028-05-31")).toBe(true);

    const virada = await virarTemporada(
      repositorios,
      repositorios.obterBanco,
      temporadas,
      "2028-05-31",
      42,
    );
    expect(virada.anoNovo).toBe(2028);
    // Escada do piloto: 3 descem da La Liga, 3 sobem da LaLiga2 (9.56).
    expect(virada.movimentacoes).toHaveLength(6);

    const titulos = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM titulos",
    );
    expect(titulos[0]?.total).toBe(2);

    const de2028 = await abrirTemporadas(repositorios, "2028-08-01", 42);
    expect(de2028[0]?.calendario.inicio).toBe("2028-08-01");
    expect(de2028[0]?.calendario.fim).toBe("2029-05-31");
    expect(de2028.map((t) => t.competicao.nome).sort()).toEqual(["La Liga", "LaLiga2"]);
    const totalParticipacoes = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM participacoes",
    );
    expect(totalParticipacoes[0]?.total).toBe(84);
    // 842 partidas ponta a ponta: teto folgado como no piloto da Itália.
  }, 120000);
});
