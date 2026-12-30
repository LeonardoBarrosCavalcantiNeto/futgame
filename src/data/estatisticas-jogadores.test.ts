import { describe, expect, it } from "vitest";
import type { Banco } from "./banco";
import { criarBancoDeTeste } from "./banco-de-teste";
import {
  artilhariaDaCarreira,
  assistenciasDaCarreira,
  artilhariaDaTemporada,
  estatisticasDosJogadores,
  titulosPorClube,
} from "./estatisticas-jogadores";
import { criarPartidaRepositorio } from "./repositorios/partida-repositorio";
import { criarTemporadaRepositorio } from "./repositorios/temporada-repositorio";

async function inserirId(banco: Banco, sql: string, parametros: unknown[]): Promise<number> {
  const { lastInsertId } = await banco.execute(sql, parametros);
  if (lastInsertId === undefined) throw new Error("Sem id inserido.");
  return lastInsertId;
}

/** Liga com 2 clubes e 22 jogadores; duas partidas agendadas na temporada. */
async function preparar() {
  const banco = await criarBancoDeTeste();
  const obterBanco = async () => banco;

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

  const nomes: Record<number, string> = {
    1: "Zé",
    2: "Ana",
    3: "Carlos",
    4: "Beto",
    5: "Duda",
  };
  for (let id = 1; id <= 22; id++) {
    const nome = nomes[id] ?? `Jogador ${id}`;
    await banco.execute(
      `INSERT INTO jogadores (id, nome, data_nascimento, nacionalidade, posicao, pe, potencial)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, nome, "2000-01-01", "Brasil", "MC", "D", 70],
    );
  }

  const temporadas = criarTemporadaRepositorio(obterBanco);
  const partidas = criarPartidaRepositorio(obterBanco);
  const temporada = await temporadas.criar(competicaoId, 2027);
  await partidas.inserirCalendario(temporada.id, [
    { rodada: 1, data: "2027-04-04", mandanteId, visitanteId },
    { rodada: 2, data: "2027-04-11", mandanteId: visitanteId, visitanteId: mandanteId },
  ]);
  const [primeira, segunda] = await partidas.listarDaTemporada(temporada.id);
  if (!primeira || !segunda) throw new Error("Partidas não criadas.");

  return {
    partidas,
    obterBanco,
    temporadaId: temporada.id,
    mandanteId,
    visitanteId,
    primeira,
    segunda,
  };
}

describe("estatisticasDosJogadores", () => {
  it("conta gols e cartões por jogador nas partidas da temporada", async () => {
    const { partidas, obterBanco, temporadaId, mandanteId, visitanteId, primeira, segunda } =
      await preparar();

    await partidas.registrarResultado(primeira.id, {
      golsMandante: 2,
      golsVisitante: 1,
      seed: 1,
      eventos: [
        { minuto: 10, tipo: "GOL", jogadorId: 1, clubeId: mandanteId },
        { minuto: 20, tipo: "GOL", jogadorId: 1, clubeId: mandanteId },
        { minuto: 30, tipo: "CARTAO_AMARELO", jogadorId: 1, clubeId: mandanteId },
        { minuto: 50, tipo: "GOL", jogadorId: 2, clubeId: visitanteId },
        { minuto: 60, tipo: "CARTAO_VERMELHO", jogadorId: 3, clubeId: visitanteId },
      ],
    });
    await partidas.registrarResultado(segunda.id, {
      golsMandante: 1,
      golsVisitante: 0,
      seed: 2,
      eventos: [{ minuto: 15, tipo: "GOL", jogadorId: 2, clubeId: visitanteId }],
    });

    const estatisticas = await estatisticasDosJogadores(partidas, obterBanco, temporadaId);

    const porId = new Map(estatisticas.map((e) => [e.jogadorId, e] as const));
    expect(porId.get(1)).toEqual({
      jogadorId: 1,
      clubeId: mandanteId,
      nome: "Zé",
      gols: 2,
      amarelos: 1,
      vermelhos: 0,
    });
    expect(porId.get(2)).toEqual({
      jogadorId: 2,
      clubeId: visitanteId,
      nome: "Ana",
      gols: 2,
      amarelos: 0,
      vermelhos: 0,
    });
    expect(porId.get(3)).toEqual({
      jogadorId: 3,
      clubeId: visitanteId,
      nome: "Carlos",
      gols: 0,
      amarelos: 0,
      vermelhos: 1,
    });
    expect(estatisticas).toHaveLength(3);
  });

  it("devolve lista vazia quando ainda não há eventos", async () => {
    const { partidas, obterBanco, temporadaId } = await preparar();

    expect(await estatisticasDosJogadores(partidas, obterBanco, temporadaId)).toEqual([]);
    expect(await artilhariaDaTemporada(partidas, obterBanco, temporadaId)).toEqual([]);
  });
});

describe("artilhariaDaTemporada", () => {
  it("traz só quem fez gol, do mais artilheiro ao menos, com desempate por nome", async () => {
    const { partidas, obterBanco, temporadaId, mandanteId, visitanteId, primeira, segunda } =
      await preparar();

    await partidas.registrarResultado(primeira.id, {
      golsMandante: 2,
      golsVisitante: 1,
      seed: 1,
      eventos: [
        { minuto: 10, tipo: "GOL", jogadorId: 1, clubeId: mandanteId },
        { minuto: 20, tipo: "GOL", jogadorId: 1, clubeId: mandanteId },
        { minuto: 50, tipo: "GOL", jogadorId: 2, clubeId: visitanteId },
      ],
    });
    await partidas.registrarResultado(segunda.id, {
      golsMandante: 3,
      golsVisitante: 0,
      seed: 2,
      eventos: [
        { minuto: 15, tipo: "GOL", jogadorId: 2, clubeId: visitanteId },
        { minuto: 25, tipo: "GOL", jogadorId: 2, clubeId: visitanteId },
        { minuto: 35, tipo: "GOL", jogadorId: 3, clubeId: visitanteId },
      ],
    });

    const artilharia = await artilhariaDaTemporada(partidas, obterBanco, temporadaId);

    expect(artilharia.map((e) => [e.nome, e.gols])).toEqual([
      ["Ana", 3],
      ["Zé", 2],
      ["Carlos", 1],
    ]);
  });
});

describe("recordes da carreira (9.12)", () => {
  it("artilharia soma os gols de todas as partidas e respeita o limite", async () => {
    const { obterBanco, primeira, segunda, mandanteId, visitanteId } = await preparar();
    const banco = await obterBanco();
    const gol = (partidaId: number, minuto: number, jogadorId: number, clubeId: number) =>
      banco.execute(
        "INSERT INTO eventos_partida (partida_id, minuto, tipo, jogador_id, clube_id) VALUES ($1, $2, 'GOL', $3, $4)",
        [partidaId, minuto, jogadorId, clubeId],
      );
    await gol(primeira.id, 10, 1, mandanteId);
    await gol(primeira.id, 20, 1, mandanteId);
    await gol(segunda.id, 30, 1, mandanteId);
    await gol(segunda.id, 40, 2, visitanteId);
    // Cartão não entra na artilharia.
    await banco.execute(
      "INSERT INTO eventos_partida (partida_id, minuto, tipo, jogador_id, clube_id) VALUES ($1, 50, 'CARTAO_AMARELO', 1, $2)",
      [segunda.id, mandanteId],
    );

    expect(await artilhariaDaCarreira(obterBanco)).toEqual([
      { jogadorId: 1, nome: "Zé", gols: 3 },
      { jogadorId: 2, nome: "Ana", gols: 1 },
    ]);
    expect(await artilhariaDaCarreira(obterBanco, 1)).toEqual([
      { jogadorId: 1, nome: "Zé", gols: 3 },
    ]);
  });

  it("assistências da carreira somam os eventos ASSISTENCIA (9.23)", async () => {
    const { obterBanco, primeira, segunda, mandanteId, visitanteId } = await preparar();
    const banco = await obterBanco();
    const assistencia = (partidaId: number, jogadorId: number, clubeId: number) =>
      banco.execute(
        "INSERT INTO eventos_partida (partida_id, minuto, tipo, jogador_id, clube_id) VALUES ($1, 10, 'ASSISTENCIA', $2, $3)",
        [partidaId, jogadorId, clubeId],
      );
    await assistencia(primeira.id, 2, visitanteId);
    await assistencia(segunda.id, 2, visitanteId);
    await assistencia(segunda.id, 1, mandanteId);

    expect(await assistenciasDaCarreira(obterBanco)).toEqual([
      { jogadorId: 2, nome: "Ana", assistencias: 2 },
      { jogadorId: 1, nome: "Zé", assistencias: 1 },
    ]);
  });

  it("títulos por clube contam campeões e o ano do último título", async () => {
    const { obterBanco, mandanteId, visitanteId, temporadaId } = await preparar();
    const banco = await obterBanco();
    const temporadas = criarTemporadaRepositorio(obterBanco);
    const competicaoId = (
      await banco.select<{ competicao_id: number }[]>(
        "SELECT competicao_id FROM temporadas LIMIT 1",
      )
    )[0]!.competicao_id;
    const t2028 = await temporadas.criar(competicaoId, 2028);
    const t2029 = await temporadas.criar(competicaoId, 2029);

    const titulo = (clubeId: number, temporada: number) =>
      banco.execute(
        "INSERT INTO titulos (clube_id, competicao_id, temporada_id) VALUES ($1, $2, $3)",
        [clubeId, competicaoId, temporada],
      );
    await titulo(mandanteId, temporadaId);
    await titulo(mandanteId, t2028.id);
    await titulo(visitanteId, t2029.id);

    expect(await titulosPorClube(obterBanco)).toEqual([
      { clubeId: mandanteId, nome: "Casa FC", titulos: 2, ultimoTituloAno: 2028 },
      { clubeId: visitanteId, nome: "Fora FC", titulos: 1, ultimoTituloAno: 2029 },
    ]);
  });
});
