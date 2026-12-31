import { describe, expect, it } from "vitest";
import type { Pack } from "../core/pack/schema-pack";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import packItalia from "../packs/pack-italia-piloto.json";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackOrquestrado } from "./orquestrador-de-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { avancar, partidaPendenteEmQualquerCompeticao } from "./servico-avanco";
import { abrirTemporadas } from "./servico-carreira";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import { criarRepositoriosDaTemporada } from "./servico-temporada";
import { virarTemporada } from "./servico-virada";

/**
 * Sexto país do fluxo assistido (9.34) e primeiro com DUAS divisões (9.35):
 * Serie A + Serie B geradas das fontes reais (football.json 2025-26/it.1 e
 * it.2 + clubs it.clubs.txt, CC0) pelo mesmo script — 20 clubes cada, turno
 * e returno (380 jogos por divisão), elencos procedurais `origem: "gerado"`.
 * A fonte italiana traz só nome/cidade, sem estádio — o piloto nasce sem
 * arenas (bilheteria pela fórmula histórica por reputação) até uma fonte
 * com estádios cobri-la. Escada 3↑/3↓ diretos (real: 2 diretos + playoff).
 * Modelo europeu (9.55): o pack declara `modelo: "europeia"` — ligas e
 * Coppa Ago–Mai (datas da copa europeias: 1ª quarta de agosto → 1ª de maio).
 */
describe("piloto Itália ponta a ponta (9.34/9.35)", () => {
  it("importa 2 divisões (40 clubes, sem estádios na fonte), joga o ano, vira com 3↑/3↓ e recarrega sem duplicar", async () => {
    const banco = await criarBancoDeTeste();
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    const relatorio = await importarPackOrquestrado(banco, packItalia as unknown as Pack);
    expect(relatorio.clubes).toBe(40);
    expect(relatorio.jogadores).toBe(800);
    expect(relatorio.estadios).toBe(0);

    const napoli = await banco.select<{ cidade: string | null; estadio_id: string | null }[]>(
      "SELECT cidade, estadio_id FROM clubes WHERE nome = 'SSC Napoli'",
    );
    expect(napoli[0]).toEqual({ cidade: "Napoli", estadio_id: null });

    const temporadas = await abrirTemporadas(repositorios, "2027-08-01", 42);
    expect(temporadas[0]?.competicao.modelo).toBe("europeia");
    expect(temporadas[0]?.calendario).toMatchObject({ inicio: "2027-08-01", fim: "2028-05-31" });
    // A copa não vira temporada (o avanço a alcança pelas datas das partidas).
    expect(temporadas.map((t) => t.competicao.nome).sort()).toEqual(["Serie A", "Serie B"]);
    // Liga + copa nacional no mesmo ano (8.3): 40 clubes × 2 competições.
    const participacoes = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM participacoes",
    );
    expect(participacoes[0]?.total).toBe(80);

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

    // Jogos reais (marcadores de bye são auto-confrontos, fora da conta):
    // 380 (A) + 380 (B) + 69 da copa (8 preliminares + chave de 32 em ida e volta).
    const totais = await banco.select<{ total: number; agendadas: number }[]>(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status = 'AGENDADA' THEN 1 ELSE 0 END) AS agendadas
       FROM partidas WHERE mandante_id <> visitante_id`,
    );
    expect(totais[0]).toEqual({ total: 829, agendadas: 0 });
    // Final da Coppa na 1ª quarta de maio europeia (9.55).
    const datasCopa = await banco.select<{ max_data: string }[]>(
      `SELECT MAX(p.data) AS max_data FROM partidas p
       JOIN temporadas t ON t.id = p.temporada_id
       JOIN competicoes c ON c.id = t.competicao_id WHERE c.tipo = 'COPA'`,
    );
    expect(datasCopa[0]?.max_data).toBe("2028-05-03");

    // Premiação por fase vencida da copa (9.30) rodou no ano.
    const premiacaoFase = await banco.select<{ total: number }[]>(
      `SELECT COUNT(*) AS total FROM financas
       WHERE categoria = 'PREMIACAO' AND descricao LIKE 'Premiação por fase vencida da Coppa Italia%'`,
    );
    expect(premiacaoFase[0]?.total).toBeGreaterThan(0);

    const virada = await virarTemporada(
      repositorios,
      repositorios.obterBanco,
      temporadas,
      "2028-05-31",
      42,
    );
    expect(virada.anoNovo).toBe(2028);
    // Escada real do piloto: 3 descem da Serie A, 3 sobem da Serie B.
    expect(virada.movimentacoes).toHaveLength(6);

    // Títulos: campeão de cada liga (na virada) + campeão da copa (na final).
    const titulos = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM titulos",
    );
    expect(titulos[0]?.total).toBe(3);

    const de2028 = await abrirTemporadas(repositorios, "2028-08-01", 42);
    expect(de2028[0]?.calendario.inicio).toBe("2028-08-01");
    expect(de2028[0]?.calendario.fim).toBe("2029-05-31");
    expect(de2028.map((t) => t.competicao.nome).sort()).toEqual(["Serie A", "Serie B"]);
    const totalParticipacoes = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM participacoes",
    );
    expect(totalParticipacoes[0]?.total).toBe(160);
  }, 120000);
});
