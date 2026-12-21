import { describe, expect, it } from "vitest";
import { Aleatorio } from "../core/aleatorio";
import { vencedorDoConfronto } from "../core/copa/mata-mata";
import { gerarPackDePais, type MoldePais } from "../core/pack/molde-competicao";
import type { DadosClube } from "../core/pack/gerar-pack";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { criarBancoDeTeste } from "./banco-de-teste";
import { classificacaoDaTemporada } from "./classificacao-da-temporada";
import { importarPackNoBanco } from "./importador-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { avancar } from "./servico-avanco";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";

const MOLDE: MoldePais = {
  id: "ligaplayoffs",
  nomeDoPack: "Liga Playoffs",
  divisoes: [
    {
      nome: "Liga Playoffs",
      clubes: 8,
      formato: "playoffs",
      reputacaoTopo: 80,
      reputacaoBase: 60,
      sobem: 0,
      descem: 0,
      classificadosPlayoffs: 4,
    },
  ],
  clubesPorDivisao: [
    Array.from({ length: 8 }, (_, i) => [
      `Clube P ${i + 1}`,
      `P${i + 1}`.padStart(3, "0").slice(0, 4),
      "#3366cc",
      "#ffffff",
    ]) as DadosClube[],
  ],
};

/** Vencedor de um jogo único pelos mesmos critérios da geração (50×50). */
function vencedor(partida: {
  mandanteId: number;
  visitanteId: number;
  golsMandante: number | null;
  golsVisitante: number | null;
}): number {
  return vencedorDoConfronto(
    [
      {
        mandanteId: partida.mandanteId,
        visitanteId: partida.visitanteId,
        golsMandante: partida.golsMandante ?? 0,
        golsVisitante: partida.golsVisitante ?? 0,
      },
    ],
    50,
    50,
    new Aleatorio(partida.mandanteId * 31 + partida.visitanteId),
  );
}

describe("playoffs de liga pelo avanço (8.4-2)", () => {
  it("gera semifinal e final quando a fase regular acaba, e fecha o campeão da chave", async () => {
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, gerarPackDePais(MOLDE, 5));
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    const escalacaoDoClube: EscalacaoDoClube = async (clubeId) =>
      montarEscalacao(await jogadorRepositorio.listarPorClube(clubeId, banco), "4-3-3", clubeId);
    const temporadas = await iniciarTemporada(repositorios, 2027, 42);
    const [clubeDoTreinador] = await repositorios.competicoes.listarIdsDosClubes(
      temporadas[0]!.competicao.id,
    );
    if (clubeDoTreinador === undefined) throw new Error("Liga sem clubes.");

    // Avança até o fim empurrando a partida do treinador (2D simulada) assim
    // que ela aparece pendente — inclusive nas rodadas eliminatórias.
    let data = "2027-01-01";
    for (let passo = 0; passo < 100; passo++) {
      let avanco;
      try {
        avanco = await avancar(repositorios, escalacaoDoClube, temporadas, clubeDoTreinador, data);
      } catch (e) {
        if (e instanceof Error && /acabou/.test(e.message)) break;
        throw e;
      }
      data = avanco.data;
      if (avanco.partidaDoTreinador) {
        const partida = avanco.partidaDoTreinador;
        const seed = sementeDaPartida(partida.id);
        const resultado = simularPartida(
          await escalacaoDoClube(partida.mandanteId),
          await escalacaoDoClube(partida.visitanteId),
          seed,
        );
        await gravarResultadoDaPartida(repositorios, partida, resultado, seed);
      }
      if (avanco.evento.tipo === "FIM_TEMPORADA") break;
    }

    const temporadaId = temporadas[0]!.temporada.id;
    const partidas = await repositorios.partidas.listarDaTemporada(temporadaId);
    // 8 clubes, turno e returno: 14 rodadas regulares (56 jogos).
    const regulares = partidas.filter((p) => p.rodada <= 14);
    expect(regulares).toHaveLength(56);
    expect(regulares.every((p) => p.status === "FINALIZADA")).toBe(true);

    // Semifinais (rodada 15): os 4 primeiros da tabela regular, pareados pela
    // chave semeada (1º×4º, 2º×3º — mandos conforme a ordem da chave).
    const tabelaRegular = await classificacaoDaTemporada(
      repositorios.competicoes,
      repositorios.partidas,
      temporadas[0]!.competicao.id,
      temporadaId,
      14,
    );
    const top4 = tabelaRegular.slice(0, 4).map((linha) => linha.clubeId);
    const semis = partidas.filter((p) => p.rodada === 15);
    expect(semis).toHaveLength(2);
    expect(new Set(semis.flatMap((p) => [p.mandanteId, p.visitanteId]))).toEqual(new Set(top4));
    expect(semis.every((p) => p.status === "FINALIZADA")).toBe(true);

    // Final (rodada 16): os vencedores das semifinais, um único jogo, fechada.
    const final = partidas.filter((p) => p.rodada === 16);
    expect(final).toHaveLength(1);
    expect(final[0]?.status).toBe("FINALIZADA");
    const vencedoresSemis = semis.map(vencedor);
    expect(new Set([final[0]!.mandanteId, final[0]!.visitanteId])).toEqual(
      new Set(vencedoresSemis),
    );

    // Nenhuma rodada além da final foi gerada.
    expect(partidas.filter((p) => p.rodada > 16)).toHaveLength(0);
  });
});
