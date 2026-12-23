import { describe, expect, it } from "vitest";
import type { EventoGravado } from "../../core/modelos/resultado-partida";
import { escalar } from "../../engine/auxiliares-teste";
import { resultadoParaGravar } from "../../engine/eventos-para-gravar";
import { simularPartida } from "../../engine/partida";
import type { Banco } from "../banco";
import { criarBancoDeTeste } from "../banco-de-teste";
import { criarPartidaRepositorio } from "./partida-repositorio";
import { criarTemporadaRepositorio } from "./temporada-repositorio";

async function inserirId(banco: Banco, sql: string, parametros: unknown[]): Promise<number> {
  const { lastInsertId } = await banco.execute(sql, parametros);
  if (lastInsertId === undefined) throw new Error("Sem id inserido.");
  return lastInsertId;
}

/** Uma liga com dois clubes, 22 jogadores (ids 1 a 22) e uma partida agendada entre os clubes. */
async function prepararPartida() {
  const banco = await criarBancoDeTeste();
  const competicaoId = await inserirId(
    banco,
    "INSERT INTO competicoes (nome, tipo, nivel) VALUES ($1, $2, $3)",
    ["Série A", "LIGA", 1],
  );
  const sqlClube = `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
                    VALUES ($1, $2, $3, $4, $5, $6)`;
  const mandanteId = await inserirId(banco, sqlClube, [
    "Casa FC",
    "CAS",
    "#ff0000",
    "#ffffff",
    50,
    competicaoId,
  ]);
  const visitanteId = await inserirId(banco, sqlClube, [
    "Fora FC",
    "FOR",
    "#0000ff",
    "#ffffff",
    50,
    competicaoId,
  ]);
  for (let id = 1; id <= 22; id++) {
    await banco.execute(
      `INSERT INTO jogadores (id, nome, data_nascimento, nacionalidade, posicao, pe, potencial)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, `Jogador ${id}`, "2000-01-01", "Brasil", "MC", "D", 70],
    );
  }

  const obterBanco = async () => banco;
  const temporadas = criarTemporadaRepositorio(obterBanco);
  const partidas = criarPartidaRepositorio(obterBanco);
  const temporada = await temporadas.criar(competicaoId, 2027);
  await partidas.inserirCalendario(temporada.id, [
    { rodada: 1, data: "2027-01-01", mandanteId, visitanteId },
  ]);
  const [partida] = await partidas.listarDaRodada(temporada.id, 1);
  if (!partida) throw new Error("Partida não criada.");

  return { partidas, partida, mandanteId, visitanteId };
}

describe("registrarResultado", () => {
  it("grava gols, seed, status FINALIZADA e os eventos na ordem", async () => {
    const { partidas, partida, mandanteId, visitanteId } = await prepararPartida();
    const eventos: EventoGravado[] = [
      { minuto: 12, tipo: "GOL", jogadorId: 3, clubeId: mandanteId },
      { minuto: 40, tipo: "CARTAO_AMARELO", jogadorId: 15, clubeId: visitanteId },
      { minuto: 77, tipo: "GOL", jogadorId: 18, clubeId: visitanteId },
    ];

    await partidas.registrarResultado(partida.id, {
      golsMandante: 1,
      golsVisitante: 1,
      seed: 123,
      eventos,
    });

    expect(await partidas.buscarPorId(partida.id)).toMatchObject({
      status: "FINALIZADA",
      golsMandante: 1,
      golsVisitante: 1,
      seed: 123,
    });
    expect(await partidas.listarEventos(partida.id)).toEqual(eventos);
  });

  it("aceita um 0 a 0 sem eventos", async () => {
    const { partidas, partida } = await prepararPartida();
    await partidas.registrarResultado(partida.id, {
      golsMandante: 0,
      golsVisitante: 0,
      seed: 1,
      eventos: [],
    });
    expect((await partidas.buscarPorId(partida.id))?.status).toBe("FINALIZADA");
    expect(await partidas.listarEventos(partida.id)).toEqual([]);
  });

  it("recusa partida que já tem resultado e partida que não existe", async () => {
    const { partidas, partida } = await prepararPartida();
    const resultado = { golsMandante: 0, golsVisitante: 0, seed: 1, eventos: [] };
    await partidas.registrarResultado(partida.id, resultado);
    await expect(partidas.registrarResultado(partida.id, resultado)).rejects.toThrow();
    await expect(partidas.registrarResultado(999999, resultado)).rejects.toThrow();
  });

  it("se a gravação falhar no meio, a partida continua AGENDADA e dá para repetir", async () => {
    const { partidas, partida, mandanteId } = await prepararPartida();
    const invalido: EventoGravado[] = [
      { minuto: 10, tipo: "GOL", jogadorId: 9999, clubeId: mandanteId },
    ];
    await expect(
      partidas.registrarResultado(partida.id, {
        golsMandante: 1,
        golsVisitante: 0,
        seed: 7,
        eventos: invalido,
      }),
    ).rejects.toThrow();
    expect((await partidas.buscarPorId(partida.id))?.status).toBe("AGENDADA");
    expect(await partidas.listarEventos(partida.id)).toEqual([]);

    const valido: EventoGravado[] = [
      { minuto: 10, tipo: "GOL", jogadorId: 3, clubeId: mandanteId },
    ];
    await partidas.registrarResultado(partida.id, {
      golsMandante: 1,
      golsVisitante: 0,
      seed: 7,
      eventos: valido,
    });
    expect(await partidas.listarEventos(partida.id)).toEqual(valido);
  });

  it("grava uma partida simulada pelo motor e os gols batem com o placar", async () => {
    const { partidas, partida, mandanteId, visitanteId } = await prepararPartida();
    const casa = escalar(() => 70, 1, 1);
    const fora = escalar(() => 70, 2, 12);

    let seed = 1;
    let resultado = simularPartida(casa, fora, seed);
    while (resultado.placar.casa + resultado.placar.fora < 2 && seed < 200) {
      seed += 1;
      resultado = simularPartida(casa, fora, seed);
    }
    expect(resultado.placar.casa + resultado.placar.fora).toBeGreaterThanOrEqual(2);

    const gravar = resultadoParaGravar(resultado, mandanteId, visitanteId, seed);
    await partidas.registrarResultado(partida.id, gravar);

    const gravada = await partidas.buscarPorId(partida.id);
    expect(gravada).toMatchObject({
      status: "FINALIZADA",
      golsMandante: resultado.placar.casa,
      golsVisitante: resultado.placar.fora,
      seed,
    });

    const eventos = await partidas.listarEventos(partida.id);
    expect(eventos).toEqual(gravar.eventos);
    expect(eventos.filter((e) => e.tipo === "GOL" && e.clubeId === mandanteId)).toHaveLength(
      resultado.placar.casa,
    );
    expect(eventos.filter((e) => e.tipo === "GOL" && e.clubeId === visitanteId)).toHaveLength(
      resultado.placar.fora,
    );
  });
});

describe("listarPendentesDoClube (8.7-1)", () => {
  it("devolve só agendadas do clube até a data, na ordem data/rodada/id, sem marcador de bye", async () => {
    const { partidas, partida, mandanteId, visitanteId } = await prepararPartida();
    // partida: rodada 1 em 2027-01-01 (mandante × visitante).
    await partidas.inserirCalendario(partida.temporadaId, [
      { rodada: 2, data: "2027-01-08", mandanteId: visitanteId, visitanteId: mandanteId },
      { rodada: 3, data: "2027-02-01", mandanteId, visitanteId: mandanteId },
      { rodada: 4, data: "2027-03-01", mandanteId, visitanteId },
    ]);
    // A rodada 2 é finalizada: sai da lista.
    const rodada2 = (await partidas.listarDaRodada(partida.temporadaId, 2))[0]!;
    await partidas.registrarResultado(rodada2.id, {
      golsMandante: 0,
      golsVisitante: 0,
      seed: 1,
      eventos: [],
    });

    const pendentes = partidas.listarPendentesDoClube;
    const ateJaneiro = await pendentes(partida.temporadaId, mandanteId, "2027-01-31");
    expect(ateJaneiro.map((p) => p.id)).toEqual([partida.id]);
    const ateMarco = await pendentes(partida.temporadaId, mandanteId, "2027-03-01");
    expect(ateMarco.map((p) => [p.rodada, p.data])).toEqual([
      [1, "2027-01-01"],
      [4, "2027-03-01"],
    ]);
    // Outro clube envolvido vê as mesmas; clube de fora, nada.
    expect(await pendentes(partida.temporadaId, visitanteId, "2027-01-01")).toHaveLength(1);
    expect(await pendentes(partida.temporadaId, 9999, "2027-12-31")).toEqual([]);
  });
});
