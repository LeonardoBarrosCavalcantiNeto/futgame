import { describe, expect, it } from "vitest";
import type { Pack } from "../core/pack/schema-pack";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import packAustria from "../packs/pack-austria-piloto.json";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackOrquestrado } from "./orquestrador-de-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { avancar, partidaPendenteEmQualquerCompeticao } from "./servico-avanco";
import { abrirTemporadas } from "./servico-carreira";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import { criarRepositoriosDaTemporada } from "./servico-temporada";
import { virarTemporada } from "./servico-virada";

/**
 * Segundo país do fluxo assistido (IA-3): a Bundesliga austríaca gerada das
 * fontes reais (football.json 2025-26/at.1 + clubs at.clubs.txt, CC0) pelo
 * mesmo script do piloto inglês — 12 clubes em turno e returno (132 jogos).
 * Divergência registrada: o formato real tem grupo de campeonato após as
 * 22 rodadas; o piloto modela só a fase regular em turno e returno.
 * Modelo europeu (9.48): o pack declara `modelo: "europeia"` — temporada
 * 2027-08-01 → 2028-05-31, virada recomeçando em 2028-08-01.
 * Segunda divisão ✅ (9.59): 2. Liga (16 clubes, 240 jogos) do at.2.json,
 * escada 1↑/1↓ direta (real: campeão sobe + playoff). O "Austria Wien II"
 * dos jogos é o satélite Young Violets do cadastro OF (variante com FK que
 * não reconcilia por slug) — complemento local mínimo, ver script.
 */
describe("piloto Áustria ponta a ponta (IA-3)", () => {
  it("importa os 28 clubes com estádios, joga 372 partidas, vira 1↑/1↓ e recarrega sem duplicar", async () => {
    const banco = await criarBancoDeTeste();
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    const relatorio = await importarPackOrquestrado(banco, packAustria as unknown as Pack);
    expect(relatorio.clubes).toBe(28);
    expect(relatorio.jogadores).toBe(560);

    const allianz = await banco.select<{ nome: string; cidade: string | null }[]>(
      `SELECT e.nome, c.cidade FROM clubes c JOIN estadios e ON e.id = c.estadio_id
       WHERE c.nome = 'SK Rapid Wien'`,
    );
    expect(allianz[0]).toEqual({ nome: "Allianz Stadion", cidade: "Wien" });

    const temporadas = await abrirTemporadas(repositorios, "2027-08-01", 42);
    expect(temporadas.map((t) => t.competicao.nome).sort()).toEqual(["2. Liga", "Bundesliga"]);
    // O modelo do país foi persistido na competição e rege o calendário.
    expect(temporadas[0]?.competicao.modelo).toBe("europeia");
    expect(temporadas[0]?.calendario.inicio).toBe("2027-08-01");
    expect(temporadas[0]?.calendario.fim).toBe("2028-05-31");
    expect(temporadas[0]?.calendario.datasDasRodadas[0]).toBe("2027-08-14");
    const participacoes = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM participacoes",
    );
    expect(participacoes[0]?.total).toBe(28);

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
    // 132 da Bundesliga + 240 da 2. Liga.
    expect(partidas).toHaveLength(372);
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
    // Escada do piloto: 1 desce da Bundesliga, 1 sobe da 2. Liga (9.59).
    expect(virada.movimentacoes).toHaveLength(2);

    const titulos = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM titulos",
    );
    expect(titulos[0]?.total).toBe(2);

    const de2028 = await abrirTemporadas(repositorios, "2028-08-01", 42);
    expect(de2028[0]?.calendario.inicio).toBe("2028-08-01");
    expect(de2028[0]?.calendario.fim).toBe("2029-05-31");
    expect(de2028.map((t) => t.competicao.nome).sort()).toEqual(["2. Liga", "Bundesliga"]);
    const totalParticipacoes = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM participacoes",
    );
    expect(totalParticipacoes[0]?.total).toBe(56);
    // 372 partidas ponta a ponta: teto folgado como os demais pilotos.
  }, 120000);
});
