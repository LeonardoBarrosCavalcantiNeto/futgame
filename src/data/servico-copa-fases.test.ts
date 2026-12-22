import { describe, expect, it } from "vitest";
import { chaveDeEnfrentamento } from "../core/competicoes/suico";
import { gerarPackDePais, type MoldePais } from "../core/pack/molde-competicao";
import type { DadosClube } from "../core/pack/gerar-pack";
import { montarEscalacao } from "../engine/montar-escalacao";
import { simularPartida } from "../engine/partida";
import { sementeDaPartida } from "../engine/semente-da-partida";
import { criarBancoDeTeste } from "./banco-de-teste";
import { importarPackNoBanco } from "./importador-pack";
import { jogadorRepositorio } from "./repositorios/jogador-repositorio";
import { avancar, partidaPendenteEmQualquerCompeticao } from "./servico-avanco";
import { abrirCopaFaseDeLiga, abrirCopaSuica } from "./servico-copa-fases";
import { gravarResultadoDaPartida, type EscalacaoDoClube } from "./servico-rodada";
import { criarRepositoriosDaTemporada, iniciarTemporada } from "./servico-temporada";

function etapaJson(parcial: Record<string, unknown>): string {
  return JSON.stringify([
    {
      id: "fase",
      nome: "Fase suíça",
      tipo: "suico",
      sequencia: 1,
      partidasPorConfronto: 1,
      mandoInvertido: false,
      quantidadeParticipantes: 8,
      pontosVitoria: 3,
      pontosEmpate: 1,
      pontosDerrota: 0,
      rodadas: 3,
      ...parcial,
    },
  ]);
}

async function preparar() {
  const banco = await criarBancoDeTeste();
  for (let clubeId = 1; clubeId <= 8; clubeId++) {
    await banco.execute(
      `INSERT INTO clubes (id, nome, sigla, cor_primaria, cor_secundaria, reputacao)
       VALUES ($1, $2, $3, '#111111', '#ffffff', 60)`,
      [clubeId, `Clube ${clubeId}`, `C${clubeId}`],
    );
  }
  await banco.execute(
    `INSERT INTO competicoes (nome, tipo, nivel, formato_id, etapas_json)
     VALUES ('Copa Suíça Teste', 'COPA', NULL, 'copa-suico', $1)`,
    [etapaJson({})],
  );
  await banco.execute(
    `INSERT INTO competicoes (nome, tipo, nivel, formato_id, etapas_json)
     VALUES ('Copa Fase de Liga Teste', 'COPA', NULL, 'copa-fase-de-liga', $1)`,
    [etapaJson({ nome: "Fase de liga", tipo: "liga" })],
  );
  const repositorios = criarRepositoriosDaTemporada(async () => banco);
  const todas = await repositorios.competicoes.listar();
  const competicao = todas.find((c) => c.formatoId === "copa-suico")!;
  const competicaoFaseLiga = todas.find((c) => c.formatoId === "copa-fase-de-liga")!;
  return { banco, repositorios, competicao, competicaoFaseLiga };
}

describe("copa suíça por serviço explícito (8.4-6)", () => {
  it("abrir agenda só a rodada 1, registra participações e reabrir não duplica", async () => {
    const { repositorios, competicao } = await preparar();

    const temporada = await abrirCopaSuica(
      repositorios,
      competicao,
      2027,
      [1, 2, 3, 4, 5, 6, 7, 8],
      42,
    );
    const daTemporada = await repositorios.partidas.listarDaTemporada(temporada.id);
    expect(daTemporada).toHaveLength(4);
    expect(daTemporada.every((p) => p.rodada === 1)).toBe(true);
    expect(await repositorios.participacoes.listarIdsDosClubes(temporada.id)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);

    const deNovo = await abrirCopaSuica(
      repositorios,
      competicao,
      2027,
      [1, 2, 3, 4, 5, 6, 7, 8],
      99,
    );
    expect(deNovo.id).toBe(temporada.id);
    expect(await repositorios.partidas.listarDaTemporada(temporada.id)).toHaveLength(4);
  });
});

describe("copa com fase de liga única por serviço explícito (8.4-6)", () => {
  it("abrir agenda todas as rodadas sorteadas, sem repetir adversário, e reabrir não duplica", async () => {
    const { repositorios, competicaoFaseLiga } = await preparar();

    const temporada = await abrirCopaFaseDeLiga(
      repositorios,
      competicaoFaseLiga,
      2027,
      [1, 2, 3, 4, 5, 6, 7, 8],
      42,
    );
    const partidas = await repositorios.partidas.listarDaTemporada(temporada.id);
    // 3 rodadas × 4 confrontos, todas agendadas na abertura.
    expect(partidas).toHaveLength(12);
    expect(new Set(partidas.map((p) => p.rodada))).toEqual(new Set([1, 2, 3]));
    // Cada clube enfrenta 3 adversários DISTINTOS (fase parcial, não todos-contra-todos).
    for (let clubeId = 1; clubeId <= 8; clubeId++) {
      const adversarios = partidas
        .filter((p) => p.mandanteId === clubeId || p.visitanteId === clubeId)
        .map((p) => (p.mandanteId === clubeId ? p.visitanteId : p.mandanteId));
      expect(adversarios).toHaveLength(3);
      expect(new Set(adversarios).size).toBe(3);
    }
    expect(await repositorios.participacoes.listarIdsDosClubes(temporada.id)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);

    const deNovo = await abrirCopaFaseDeLiga(
      repositorios,
      competicaoFaseLiga,
      2027,
      [1, 2, 3, 4, 5, 6, 7, 8],
      99,
    );
    expect(deNovo.id).toBe(temporada.id);
    expect(await repositorios.partidas.listarDaTemporada(temporada.id)).toHaveLength(12);
  });
});

const MOLDE_LIGA: MoldePais = {
  id: "ligasimples",
  nomeDoPack: "Liga Simples",
  divisoes: [
    {
      nome: "Liga Simples",
      clubes: 8,
      formato: "turno-returno",
      reputacaoTopo: 80,
      reputacaoBase: 60,
      sobem: 0,
      descem: 0,
    },
  ],
  clubesPorDivisao: [
    Array.from({ length: 8 }, (_, i) => [
      `Clube L ${i + 1}`,
      `L${i + 1}`.padStart(3, "0").slice(0, 4),
      "#3366cc",
      "#ffffff",
    ]) as DadosClube[],
  ],
};

describe("copa suíça pelo avanço (8.4-6)", () => {
  it("joga as 3 rodadas progressivamente, sem repetir adversário, destravando a partida do treinador", async () => {
    const banco = await criarBancoDeTeste();
    await importarPackNoBanco(banco, gerarPackDePais(MOLDE_LIGA, 5));
    const repositorios = criarRepositoriosDaTemporada(async () => banco);
    const escalacaoDoClube: EscalacaoDoClube = async (clubeId) =>
      montarEscalacao(await jogadorRepositorio.listarPorClube(clubeId, banco), "4-3-3", clubeId);
    const temporadas = await iniciarTemporada(repositorios, 2027, 42);
    const liga = temporadas[0]!;
    const clubes = await repositorios.competicoes.listarIdsDosClubes(liga.competicao.id);
    const clubeDoTreinador = clubes[0]!;

    await banco.execute(
      `INSERT INTO competicoes (nome, tipo, nivel, formato_id, etapas_json)
       VALUES ('Copa Suíça Teste', 'COPA', NULL, 'copa-suico', $1)`,
      [etapaJson({})],
    );
    const copa = (await repositorios.competicoes.listar()).find(
      (c) => c.formatoId === "copa-suico",
    )!;
    const temporadaCopa = await abrirCopaSuica(repositorios, copa, 2027, clubes, 42);
    expect(await repositorios.partidas.listarDaTemporada(temporadaCopa.id)).toHaveLength(4);

    // Dirige o ano como a UI: resolve a partida pendente do treinador (liga
    // ou copa) assim que ela vence, senão avança.
    const jogarPendente = async () => {
      for (;;) {
        const pendente = await partidaPendenteEmQualquerCompeticao(
          repositorios,
          clubeDoTreinador,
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
      await jogarPendente();
      let avanco;
      try {
        avanco = await avancar(repositorios, escalacaoDoClube, temporadas, clubeDoTreinador, data);
      } catch (e) {
        if (e instanceof Error && /acabou/.test(e.message)) break;
        if (e instanceof Error && /Jogue a partida/.test(e.message)) continue;
        throw e;
      }
      data = avanco.data;
      await jogarPendente();
      if (avanco.evento.tipo === "FIM_TEMPORADA") break;
    }

    const partidas = await repositorios.partidas.listarDaTemporada(temporadaCopa.id);
    expect(partidas).toHaveLength(12); // 3 rodadas suíças × 4 confrontos
    expect(new Set(partidas.map((p) => p.rodada))).toEqual(new Set([1, 2, 3]));
    expect(partidas.every((p) => p.status === "FINALIZADA")).toBe(true);
    const pares = partidas.map((p) => chaveDeEnfrentamento(p.mandanteId, p.visitanteId));
    expect(new Set(pares).size).toBe(pares.length);
  });
});

describe("etapa eliminatória após a fase única é erro explícito (revisão 8.4-9)", () => {
  it("abrir copa suíça ou fase de liga com segunda etapa declarada recusa, sem ignorar em silêncio", async () => {
    const { banco, repositorios } = await preparar();
    const duasEtapas = (primeira: Record<string, unknown>) =>
      JSON.stringify([
        {
          id: "fase",
          nome: "Fase",
          sequencia: 1,
          partidasPorConfronto: 1,
          mandoInvertido: false,
          quantidadeParticipantes: 8,
          pontosVitoria: 3,
          pontosEmpate: 1,
          pontosDerrota: 0,
          rodadas: 3,
          ...primeira,
        },
        {
          id: "playoffs",
          nome: "Playoffs",
          tipo: "playoff",
          sequencia: 2,
          partidasPorConfronto: 1,
          mandoInvertido: false,
          quantidadeParticipantes: 4,
          pontosVitoria: 3,
          pontosEmpate: 1,
          pontosDerrota: 0,
        },
      ]);
    await banco.execute(
      `INSERT INTO competicoes (nome, tipo, nivel, formato_id, etapas_json)
       VALUES ('Copa Suíça Híbrida', 'COPA', NULL, 'copa-suico', $1)`,
      [duasEtapas({ tipo: "suico" })],
    );
    await banco.execute(
      `INSERT INTO competicoes (nome, tipo, nivel, formato_id, etapas_json)
       VALUES ('Copa Fase Híbrida', 'COPA', NULL, 'copa-fase-de-liga', $1)`,
      [duasEtapas({ tipo: "liga" })],
    );
    const todas = await repositorios.competicoes.listar();
    const suica = todas.find((c) => c.nome === "Copa Suíça Híbrida")!;
    const faseLiga = todas.find((c) => c.nome === "Copa Fase Híbrida")!;
    const clubes = [1, 2, 3, 4, 5, 6, 7, 8];

    await expect(abrirCopaSuica(repositorios, suica, 2027, clubes, 42)).rejects.toThrow(
      /ainda não está ligada/,
    );
    await expect(abrirCopaFaseDeLiga(repositorios, faseLiga, 2027, clubes, 42)).rejects.toThrow(
      /ainda não está ligada/,
    );
  });
});
