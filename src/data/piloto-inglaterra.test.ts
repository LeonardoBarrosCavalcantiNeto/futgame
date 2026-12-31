import { describe, expect, it } from "vitest";
import type { Pack } from "../core/pack/schema-pack";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import packInglaterra from "../packs/pack-inglaterra-piloto.json";
import packAustria from "../packs/pack-austria-piloto.json";
import packEspanha from "../packs/pack-espanha-piloto.json";
import packAlemanha from "../packs/pack-alemanha-piloto.json";
import packFranca from "../packs/pack-franca-piloto.json";
import packItalia from "../packs/pack-italia-piloto.json";
import { validarPack } from "../core/pack/validar-pack";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackOrquestrado } from "./orquestrador-de-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { avancar, partidaPendenteEmQualquerCompeticao } from "./servico-avanco";
import { abrirTemporadas } from "./servico-carreira";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import { criarRepositoriosDaTemporada } from "./servico-temporada";
import { virarTemporada } from "./servico-virada";

/**
 * Piloto OpenFootball (OF-3): o pack nasceu das fontes reais (football.json
 * 2025-26/en.1 + clubs eng.clubs.txt, CC0) via scripts/gerar-pack-openfootball.ts
 * e entra pelo mesmo caminho de qualquer pack externo — importar do disco,
 * abrir, jogar o ano inteiro e virar a temporada.
 * Modelo europeu (9.51): o pack declara `modelo: "europeia"` — temporada
 * 2027-08-01 → 2028-05-31, virada reabrindo em 2028-08-01.
 */
describe("piloto Inglaterra ponta a ponta (OF-3)", () => {
  it("os pilotos embutidos no novo jogo validam na mesma porta do Brasil (9.26)", () => {
    // O App cai para o Brasil se um embutido não validar — este teste impede o silêncio.
    expect(validarPack(JSON.stringify(packInglaterra)).ok).toBe(true);
    expect(validarPack(JSON.stringify(packAustria)).ok).toBe(true);
    expect(validarPack(JSON.stringify(packEspanha)).ok).toBe(true);
    expect(validarPack(JSON.stringify(packAlemanha)).ok).toBe(true);
    expect(validarPack(JSON.stringify(packFranca)).ok).toBe(true);
    expect(validarPack(JSON.stringify(packItalia)).ok).toBe(true);
  });
  it("importa os 20 clubes com estádios, joga 380 partidas, vira e recarrega sem duplicar", async () => {
    const banco = await criarBancoDeTeste();
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    const relatorio = await importarPackOrquestrado(banco, packInglaterra as unknown as Pack);
    expect(relatorio.clubes).toBe(20);
    expect(relatorio.jogadores).toBe(400);

    // Estádio/cidade da fonte persistem como identidade do clube (8.2A).
    const anfield = await banco.select<{ nome: string; cidade: string | null }[]>(
      `SELECT e.nome, c.cidade FROM clubes c JOIN estadios e ON e.id = c.estadio_id
       WHERE c.nome = 'Liverpool FC'`,
    );
    expect(anfield[0]).toEqual({ nome: "Anfield", cidade: "Liverpool" });
    const gerados = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM jogadores WHERE origem = 'gerado'",
    );
    expect(gerados[0]?.total).toBe(400);

    const temporadas = await abrirTemporadas(repositorios, "2027-08-01", 42);
    expect(temporadas.map((t) => t.competicao.nome)).toEqual(["Premier League"]);
    expect(temporadas[0]?.competicao.modelo).toBe("europeia");
    expect(temporadas[0]?.calendario.inicio).toBe("2027-08-01");
    expect(temporadas[0]?.calendario.fim).toBe("2028-05-31");
    expect(temporadas[0]?.calendario.datasDasRodadas[0]).toBe("2027-08-14");
    const participacoes = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM participacoes",
    );
    expect(participacoes[0]?.total).toBe(20);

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
    expect(partidas).toHaveLength(380);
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

    // Recarga de 2028: temporadas/participações novas sem duplicar as de 2027.
    const de2028 = await abrirTemporadas(repositorios, "2028-08-01", 42);
    expect(de2028[0]?.calendario.inicio).toBe("2028-08-01");
    expect(de2028[0]?.calendario.fim).toBe("2029-05-31");
    expect(de2028.map((t) => t.competicao.nome)).toEqual(["Premier League"]);
    const totalParticipacoes = await banco.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM participacoes",
    );
    expect(totalParticipacoes[0]?.total).toBe(40);
  });
});
