import initSqlJs from "sql.js";
import { describe, expect, it } from "vitest";
import { criarBancoDeTeste, MIGRACOES } from "./banco-de-teste";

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

  it("migração 008 preserva finanças existentes e aceita OPERACIONAL", async () => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    db.run("PRAGMA foreign_keys = ON");
    for (const migracao of MIGRACOES.slice(0, 7)) db.exec(migracao);
    db.run(
      `INSERT INTO clubes (id, nome, sigla, cor_primaria, cor_secundaria, reputacao)
       VALUES (1, 'A FC', 'AFC', '#f00', '#fff', 70)`,
    );
    db.run(
      `INSERT INTO financas (clube_id, data, tipo, categoria, valor)
       VALUES (1, '2027-04-04', 'RECEITA', 'BILHETERIA', 80000)`,
    );

    db.exec(MIGRACOES[7]);

    const total = db.exec("SELECT COUNT(*) FROM financas")[0].values[0][0];
    expect(total).toBe(1);
    db.run(
      `INSERT INTO financas (clube_id, data, tipo, categoria, valor)
       VALUES (1, '2027-04-04', 'DESPESA', 'OPERACIONAL', 15000)`,
    );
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
