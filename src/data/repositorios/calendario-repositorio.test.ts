import { describe, expect, it } from "vitest";
import { gerarTurnoEReturno } from "../../core/competicoes/round-robin";
import type { NovaPartida } from "../../core/modelos/partida";
import type { Banco } from "../banco";
import { criarBancoDeTeste } from "../banco-de-teste";
import { criarPartidaRepositorio } from "./partida-repositorio";
import { criarTemporadaRepositorio } from "./temporada-repositorio";

async function inserirId(banco: Banco, sql: string, parametros: unknown[]): Promise<number> {
  const { lastInsertId } = await banco.execute(sql, parametros);
  if (lastInsertId === undefined) throw new Error("Sem id inserido.");
  return lastInsertId;
}

async function prepararLiga(quantidadeDeClubes: number) {
  const banco = await criarBancoDeTeste();
  const competicaoId = await inserirId(
    banco,
    "INSERT INTO competicoes (nome, tipo, nivel) VALUES ($1, $2, $3)",
    ["Série A", "LIGA", 1],
  );
  const clubes: number[] = [];
  for (let i = 1; i <= quantidadeDeClubes; i++) {
    clubes.push(
      await inserirId(
        banco,
        `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [`Clube ${i}`, `C${String(i).padStart(2, "0")}`, "#ff0000", "#ffffff", 50, competicaoId],
      ),
    );
  }
  const obterBanco = async () => banco;
  return {
    competicaoId,
    clubes,
    temporadas: criarTemporadaRepositorio(obterBanco),
    partidas: criarPartidaRepositorio(obterBanco),
  };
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

describe("temporadaRepositorio", () => {
  it("cria a temporada como NAO_INICIADA e consegue buscá-la", async () => {
    const { competicaoId, temporadas } = await prepararLiga(4);
    const criada = await temporadas.criar(competicaoId, 2027);
    expect(criada).toMatchObject({ competicaoId, ano: 2027, status: "NAO_INICIADA" });
    expect(await temporadas.buscar(competicaoId, 2027)).toEqual(criada);
    expect(await temporadas.buscar(competicaoId, 2028)).toBeNull();
  });

  it("recusa criar a mesma temporada duas vezes", async () => {
    const { competicaoId, temporadas } = await prepararLiga(4);
    await temporadas.criar(competicaoId, 2027);
    await expect(temporadas.criar(competicaoId, 2027)).rejects.toThrow();
  });

  it("recusa competição que não existe", async () => {
    const { temporadas } = await prepararLiga(4);
    await expect(temporadas.criar(999, 2027)).rejects.toThrow();
  });

  it("atualiza o status", async () => {
    const { competicaoId, temporadas } = await prepararLiga(4);
    await temporadas.criar(competicaoId, 2027);
    const temporada = await temporadas.buscar(competicaoId, 2027);
    if (!temporada) throw new Error("Temporada não encontrada.");

    await temporadas.atualizarStatus(temporada.id, "EM_ANDAMENTO");
    expect((await temporadas.buscar(competicaoId, 2027))?.status).toBe("EM_ANDAMENTO");
  });
});

describe("partidaRepositorio", () => {
  it("grava e lê o calendário de 4 clubes (6 rodadas de 2 jogos)", async () => {
    const { competicaoId, clubes, temporadas, partidas } = await prepararLiga(4);
    const temporada = await temporadas.criar(competicaoId, 2027);
    await partidas.inserirCalendario(temporada.id, calendarioDe(clubes));

    const todas = await partidas.listarDaTemporada(temporada.id);
    expect(todas).toHaveLength(12);
    expect(todas.map((p) => p.rodada)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
    for (const partida of todas) {
      expect(partida).toMatchObject({
        temporadaId: temporada.id,
        status: "AGENDADA",
        golsMandante: null,
        golsVisitante: null,
        seed: null,
        data: "2027-01-01",
      });
    }
  });

  it("lista só a rodada pedida e busca uma partida pelo id", async () => {
    const { competicaoId, clubes, temporadas, partidas } = await prepararLiga(4);
    const temporada = await temporadas.criar(competicaoId, 2027);
    const calendario = calendarioDe(clubes);
    await partidas.inserirCalendario(temporada.id, calendario);

    const rodada2 = await partidas.listarDaRodada(temporada.id, 2);
    expect(rodada2).toHaveLength(2);
    expect(rodada2.map((p) => [p.mandanteId, p.visitanteId])).toEqual(
      calendario.filter((p) => p.rodada === 2).map((p) => [p.mandanteId, p.visitanteId]),
    );

    const primeira = rodada2[0];
    if (!primeira) throw new Error("Rodada vazia.");
    expect(await partidas.buscarPorId(primeira.id)).toEqual(primeira);
    expect(await partidas.buscarPorId(999999)).toBeNull();
  });

  it("grava uma temporada inteira de 20 clubes (380 partidas, em vários lotes)", async () => {
    const { competicaoId, clubes, temporadas, partidas } = await prepararLiga(20);
    const temporada = await temporadas.criar(competicaoId, 2027);
    await partidas.inserirCalendario(temporada.id, calendarioDe(clubes));

    expect(await partidas.listarDaTemporada(temporada.id)).toHaveLength(380);
    expect(await partidas.listarDaRodada(temporada.id, 38)).toHaveLength(10);
  });

  it("recusa partida de clube que não existe", async () => {
    const { competicaoId, clubes, temporadas, partidas } = await prepararLiga(4);
    const temporada = await temporadas.criar(competicaoId, 2027);
    const [clube] = clubes;
    if (clube === undefined) throw new Error("Sem clubes.");
    await expect(
      partidas.inserirCalendario(temporada.id, [
        { rodada: 1, data: "2027-01-01", mandanteId: clube, visitanteId: 999 },
      ]),
    ).rejects.toThrow();
  });
});
