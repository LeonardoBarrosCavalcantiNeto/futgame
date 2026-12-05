import { describe, expect, it } from "vitest";
import { criarBancoDeTeste } from "./banco-de-teste";

describe("banco de teste (SQLite em memória com as migrações reais)", () => {
  it("cria as tabelas do schema", async () => {
    const banco = await criarBancoDeTeste();
    const tabelas = await banco.select<{ name: string }[]>(
      "SELECT name FROM sqlite_master WHERE type = 'table'",
    );
    const nomes = tabelas.map((t) => t.name);
    for (const esperada of [
      "clubes",
      "jogadores",
      "atributos_jogador",
      "contratos",
      "competicoes",
      "temporadas",
      "partidas",
      "eventos_partida",
      "financas",
      "saves",
    ]) {
      expect(nomes).toContain(esperada);
    }
  });

  it("aceita parâmetros $1, $2 e devolve o id inserido", async () => {
    const banco = await criarBancoDeTeste();
    const resultado = await banco.execute(
      "INSERT INTO competicoes (nome, tipo, nivel) VALUES ($1, $2, $3)",
      ["Série A", "LIGA", 1],
    );
    expect(resultado.rowsAffected).toBe(1);
    expect(resultado.lastInsertId).toBe(1);

    const linhas = await banco.select<{ id: number; nome: string }[]>(
      "SELECT id, nome FROM competicoes WHERE nome = $1",
      ["Série A"],
    );
    expect(linhas).toEqual([{ id: 1, nome: "Série A" }]);
  });

  it("aplica as chaves estrangeiras", async () => {
    const banco = await criarBancoDeTeste();
    await expect(
      banco.execute("INSERT INTO temporadas (competicao_id, ano) VALUES ($1, $2)", [999, 2027]),
    ).rejects.toThrow();
  });

  it("aplica as restrições CHECK", async () => {
    const banco = await criarBancoDeTeste();
    await expect(
      banco.execute("INSERT INTO competicoes (nome, tipo) VALUES ($1, $2)", ["X", "INVALIDO"]),
    ).rejects.toThrow();
  });

  it("devolve um banco novo e vazio a cada chamada", async () => {
    const primeiro = await criarBancoDeTeste();
    await primeiro.execute("INSERT INTO competicoes (nome, tipo) VALUES ($1, $2)", ["A", "LIGA"]);

    const segundo = await criarBancoDeTeste();
    const linhas = await segundo.select<{ total: number }[]>(
      "SELECT COUNT(*) AS total FROM competicoes",
    );
    expect(linhas[0]?.total).toBe(0);
  });
});
