import { describe, expect, it } from "vitest";
import { Aleatorio } from "../core/aleatorio";
import { calcularClassificacao, type ResultadoJogo } from "../core/competicoes/classificacao";
import { gerarTurnoEReturno } from "../core/competicoes/round-robin";
import type { NovaPartida } from "../core/modelos/partida";
import type { Banco } from "./banco";
import { criarBancoDeTeste } from "./banco-de-teste";
import { classificacaoDaTemporada } from "./classificacao-da-temporada";
import { criarCompeticaoRepositorio } from "./repositorios/competicao-repositorio";
import {
  criarPartidaRepositorio,
  type PartidaRepositorio,
} from "./repositorios/partida-repositorio";
import { criarTemporadaRepositorio } from "./repositorios/temporada-repositorio";

const SQL_CLUBE = `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
                   VALUES ($1, $2, $3, $4, $5, $6)`;

async function inserirId(banco: Banco, sql: string, parametros: unknown[]): Promise<number> {
  const { lastInsertId } = await banco.execute(sql, parametros);
  if (lastInsertId === undefined) throw new Error("Sem id inserido.");
  return lastInsertId;
}

function calendarioDe(clubes: number[]): NovaPartida[] {
  return gerarTurnoEReturno(clubes).flatMap((rodada, indice) =>
    rodada.map((confronto) => ({
      rodada: indice + 1,
      data: "2027-01-01",
      mandanteId: confronto.casa,
      visitanteId: confronto.fora,
    })),
  );
}

async function prepararLiga(quantidadeDeClubes: number) {
  const banco = await criarBancoDeTeste();
  const obterBanco = async () => banco;
  const competicoes = criarCompeticaoRepositorio(obterBanco);
  const temporadas = criarTemporadaRepositorio(obterBanco);
  const partidas = criarPartidaRepositorio(obterBanco);

  const competicaoId = await inserirId(
    banco,
    "INSERT INTO competicoes (nome, tipo, nivel) VALUES ($1, $2, $3)",
    ["Série A", "LIGA", 1],
  );
  const clubes: number[] = [];
  for (let i = 1; i <= quantidadeDeClubes; i++) {
    clubes.push(
      await inserirId(banco, SQL_CLUBE, [
        `Clube ${i}`,
        `C${String(i).padStart(2, "0")}`,
        "#ff0000",
        "#ffffff",
        50,
        competicaoId,
      ]),
    );
  }
  const temporada = await temporadas.criar(competicaoId, 2027);
  await partidas.inserirCalendario(temporada.id, calendarioDe(clubes));

  return { banco, competicoes, partidas, competicaoId, clubes, temporada };
}

/** Grava placares sorteados em todas as partidas da rodada e devolve os resultados gravados. */
async function finalizarRodada(
  partidas: PartidaRepositorio,
  temporadaId: number,
  rodada: number,
  aleatorio: Aleatorio,
): Promise<ResultadoJogo[]> {
  const resultados: ResultadoJogo[] = [];
  for (const partida of await partidas.listarDaRodada(temporadaId, rodada)) {
    const golsMandante = aleatorio.inteiro(0, 4);
    const golsVisitante = aleatorio.inteiro(0, 3);
    await partidas.registrarResultado(partida.id, {
      golsMandante,
      golsVisitante,
      seed: partida.id,
      eventos: [],
    });
    resultados.push({
      casa: partida.mandanteId,
      fora: partida.visitanteId,
      golsCasa: golsMandante,
      golsFora: golsVisitante,
    });
  }
  return resultados;
}

describe("competicaoRepositorio", () => {
  it("lista por nível, busca por nome e devolve só os clubes da competição pedida", async () => {
    const { banco, competicoes, competicaoId, clubes } = await prepararLiga(4);
    const serieBId = await inserirId(
      banco,
      "INSERT INTO competicoes (nome, tipo, nivel) VALUES ($1, $2, $3)",
      ["Série B", "LIGA", 2],
    );
    const clubeDaB = await inserirId(banco, SQL_CLUBE, [
      "Outro Clube",
      "OUT",
      "#00ff00",
      "#ffffff",
      40,
      serieBId,
    ]);

    expect((await competicoes.listar()).map((c) => c.nome)).toEqual(["Série A", "Série B"]);
    expect(await competicoes.buscarPorNome("Série B")).toMatchObject({
      id: serieBId,
      tipo: "LIGA",
      nivel: 2,
    });
    expect(await competicoes.buscarPorNome("Não existe")).toBeNull();
    expect(await competicoes.listarIdsDosClubes(competicaoId)).toEqual(clubes);
    expect(await competicoes.listarIdsDosClubes(serieBId)).toEqual([clubeDaB]);
  });
});

describe("consultas de resultados", () => {
  it("avança a próxima rodada pendente até a temporada acabar (null)", async () => {
    const { partidas, temporada } = await prepararLiga(4);
    const aleatorio = new Aleatorio(1);

    expect(await partidas.proximaRodadaPendente(temporada.id)).toBe(1);
    await finalizarRodada(partidas, temporada.id, 1, aleatorio);
    expect(await partidas.proximaRodadaPendente(temporada.id)).toBe(2);

    for (let rodada = 2; rodada <= 6; rodada++) {
      await finalizarRodada(partidas, temporada.id, rodada, aleatorio);
    }
    expect(await partidas.proximaRodadaPendente(temporada.id)).toBeNull();
  });

  it("lista só os resultados das partidas finalizadas", async () => {
    const { partidas, temporada } = await prepararLiga(4);
    expect(await partidas.listarResultados(temporada.id)).toEqual([]);

    const esperados = await finalizarRodada(partidas, temporada.id, 1, new Aleatorio(2));
    expect(await partidas.listarResultados(temporada.id)).toEqual(esperados);
  });
});

describe("classificacaoDaTemporada", () => {
  it("antes da primeira rodada, todos zerados na ordem dos ids", async () => {
    const { competicoes, partidas, competicaoId, clubes, temporada } = await prepararLiga(4);
    const tabela = await classificacaoDaTemporada(
      competicoes,
      partidas,
      competicaoId,
      temporada.id,
    );
    expect(tabela.map((l) => l.clubeId)).toEqual(clubes);
    expect(tabela.every((l) => l.jogos === 0 && l.pontos === 0)).toBe(true);
  });

  it("depois de duas rodadas, é igual ao cálculo feito direto sobre os resultados", async () => {
    const { competicoes, partidas, competicaoId, clubes, temporada } = await prepararLiga(4);
    const aleatorio = new Aleatorio(3);
    const resultados: ResultadoJogo[] = [];
    for (const rodada of [1, 2]) {
      resultados.push(...(await finalizarRodada(partidas, temporada.id, rodada, aleatorio)));
    }

    const tabela = await classificacaoDaTemporada(
      competicoes,
      partidas,
      competicaoId,
      temporada.id,
    );
    expect(tabela).toEqual(calcularClassificacao(clubes, resultados));
    expect(tabela.every((l) => l.jogos === 2)).toBe(true);
  });

  it("depois da temporada inteira, cada clube tem 6 jogos e as contas fecham", async () => {
    const { competicoes, partidas, competicaoId, temporada } = await prepararLiga(4);
    const aleatorio = new Aleatorio(4);
    for (let rodada = 1; rodada <= 6; rodada++) {
      await finalizarRodada(partidas, temporada.id, rodada, aleatorio);
    }

    const tabela = await classificacaoDaTemporada(
      competicoes,
      partidas,
      competicaoId,
      temporada.id,
    );
    expect(tabela.every((l) => l.jogos === 6)).toBe(true);
    expect(tabela.reduce((soma, l) => soma + l.golsPro, 0)).toBe(
      tabela.reduce((soma, l) => soma + l.golsContra, 0),
    );
    expect(tabela.map((l) => l.posicao)).toEqual([1, 2, 3, 4]);
  });
});
