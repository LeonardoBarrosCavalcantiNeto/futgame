import { describe, expect, it } from "vitest";
import { gerarPackDePais, type MoldePais } from "../core/pack/molde-competicao";
import type { DadosClube } from "../core/pack/gerar-pack";
import {
  chaveDeEnfrentamento,
  classificacaoSuica,
  enfrentadosDosJogos,
  parearRodadaSuica,
  type MandosDoClube,
} from "../core/competicoes/suico";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { avancar } from "./servico-avanco";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";

const MOLDE: MoldePais = {
  id: "ligasuica",
  nomeDoPack: "Liga Suica",
  divisoes: [
    {
      nome: "Liga Suica",
      clubes: 8,
      formato: "suico",
      reputacaoTopo: 80,
      reputacaoBase: 60,
      sobem: 0,
      descem: 0,
      rodadasSuicas: 3,
    },
  ],
  clubesPorDivisao: [
    Array.from({ length: 8 }, (_, i) => [
      `Clube S ${i + 1}`,
      `S${i + 1}`.padStart(3, "0").slice(0, 4),
      "#3366cc",
      "#ffffff",
    ]) as DadosClube[],
  ],
};

describe("suíço de liga pelo avanço (8.4-4)", () => {
  it("pareia cada rodada pelos resultados, sem repetir adversário", async () => {
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, gerarPackDePais(MOLDE, 5));
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    const escalacaoDoClube: EscalacaoDoClube = async (clubeId) =>
      montarEscalacao(await jogadorRepositorio.listarPorClube(clubeId, banco), "4-3-3", clubeId);
    const temporadas = await iniciarTemporada(repositorios, 2027, 42);
    const temporada = temporadas[0]!;
    const [clubeDoTreinador] = await repositorios.competicoes.listarIdsDosClubes(
      temporada.competicao.id,
    );
    if (clubeDoTreinador === undefined) throw new Error("Liga sem clubes.");

    // Abertura: só a rodada 1 existe (pareamento inicial embaralhado).
    const naAbertura = await repositorios.partidas.listarDaTemporada(temporada.temporada.id);
    expect(naAbertura).toHaveLength(4);
    expect(naAbertura.every((p) => p.rodada === 1)).toBe(true);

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

    const partidas = await repositorios.partidas.listarDaTemporada(temporada.temporada.id);
    expect(partidas).toHaveLength(12);
    expect(partidas.every((p) => p.status === "FINALIZADA")).toBe(true);
    for (const rodada of [1, 2, 3]) {
      expect(partidas.filter((p) => p.rodada === rodada)).toHaveLength(4);
    }

    // Nenhum par se repete entre as 3 rodadas; cada clube joga 3 vezes.
    const pares = partidas.map((p) => chaveDeEnfrentamento(p.mandanteId, p.visitanteId));
    expect(new Set(pares).size).toBe(pares.length);
    const clubes = await repositorios.competicoes.listarIdsDosClubes(temporada.competicao.id);
    for (const clube of clubes) {
      expect(
        partidas.filter((p) => p.mandanteId === clube || p.visitanteId === clube),
      ).toHaveLength(3);
    }

    // A rodada 2 é exatamente o pareamento do motor sobre a tabela da rodada 1
    // (classificação, enfrentados e mandos reconstruídos dos resultados).
    const rodada1 = partidas.filter((p) => p.rodada === 1);
    const resultados1 = rodada1.map((p) => ({
      casa: p.mandanteId,
      fora: p.visitanteId,
      golsCasa: p.golsMandante ?? 0,
      golsFora: p.golsVisitante ?? 0,
    }));
    const mandos = new Map<number, MandosDoClube>();
    for (const partida of rodada1) {
      const casa = mandos.get(partida.mandanteId) ?? { casa: 0, fora: 0 };
      casa.casa += 1;
      mandos.set(partida.mandanteId, casa);
      const fora = mandos.get(partida.visitanteId) ?? { casa: 0, fora: 0 };
      fora.fora += 1;
      mandos.set(partida.visitanteId, fora);
    }
    const esperado = parearRodadaSuica(
      classificacaoSuica(clubes, resultados1).map((linha) => linha.clubeId),
      enfrentadosDosJogos(resultados1),
      mandos,
    );
    const rodada2 = partidas.filter((p) => p.rodada === 2);
    expect(new Set(rodada2.map((p) => chaveDeEnfrentamento(p.mandanteId, p.visitanteId)))).toEqual(
      new Set(esperado.map((c) => chaveDeEnfrentamento(c.casa, c.fora))),
    );
  });
});
