import { describe, expect, it } from "vitest";
import type { Pack } from "../core/pack/schema-pack";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import packFranca from "../packs/pack-franca-piloto.json";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackOrquestrado } from "./orquestrador-de-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { avancar, partidaPendenteEmQualquerCompeticao } from "./servico-avanco";
import { abrirTemporadas } from "./servico-carreira";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import { criarRepositoriosDaTemporada } from "./servico-temporada";
import { virarTemporada } from "./servico-virada";

/**
 * Quinto país do fluxo assistido (9.33): Ligue 1 gerada das fontes reais
 * (football.json 2025-26/fr.1 + clubs fr.clubs.txt e mc.clubs.txt, CC0)
 * pelo mesmo script — 18 clubes em turno e returno (306 jogos), elencos
 * procedurais `origem: "gerado"`. A fonte separa Mônaco em arquivo próprio
 * (o script concatena os dois); Auxerre, Angers e Paris FC vêm sem estádio
 * na fonte, como no limite já registrado dos pilotos.
 * Modelo europeu (9.54): o pack declara `modelo: "europeia"` — temporada
 * 2027-08-01 → 2028-05-31, virada reabrindo em 2028-08-01.
 */
describe("piloto França ponta a ponta (9.33)", () => {
  it("importa os 18 clubes com estádios, joga 306 partidas, vira e recarrega sem duplicar", async () => {
    const banco = await criarBancoDeTeste();
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    const relatorio = await importarPackOrquestrado(banco, packFranca as unknown as Pack);
    expect(relatorio.clubes).toBe(18);
    expect(relatorio.jogadores).toBe(360);

    const parc = await banco.select<{ nome: string; cidade: string | null }[]>(
      `SELECT e.nome, c.cidade FROM clubes c JOIN estadios e ON e.id = c.estadio_id
       WHERE c.nome = 'Paris Saint-Germain'`,
    );
    expect(parc[0]).toEqual({ nome: "Parc des Princes", cidade: "Paris" });

    const temporadas = await abrirTemporadas(repositorios, "2027-08-01", 42);
    expect(temporadas.map((t) => t.competicao.nome)).toEqual(["Ligue 1"]);
    expect(temporadas[0]?.competicao.modelo).toBe("europeia");
    expect(temporadas[0]?.calendario.inicio).toBe("2027-08-01");
    expect(temporadas[0]?.calendario.fim).toBe("2028-05-31");
    expect(temporadas[0]?.calendario.datasDasRodadas[0]).toBe("2027-08-14");
    const participacoes = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM participacoes",
    );
    expect(participacoes[0]?.total).toBe(18);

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

    const partidas = await repositorios.partidas.listarDaTemporada(temporadas[0]!.temporada.id);
    expect(partidas).toHaveLength(306);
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
    expect(virada.movimentacoes).toEqual([]);

    const titulos = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM titulos",
    );
    expect(titulos[0]?.total).toBe(1);

    const de2028 = await abrirTemporadas(repositorios, "2028-08-01", 42);
    expect(de2028[0]?.calendario.inicio).toBe("2028-08-01");
    expect(de2028[0]?.calendario.fim).toBe("2029-05-31");
    expect(de2028.map((t) => t.competicao.nome)).toEqual(["Ligue 1"]);
    const totalParticipacoes = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM participacoes",
    );
    expect(totalParticipacoes[0]?.total).toBe(36);
  });
});
