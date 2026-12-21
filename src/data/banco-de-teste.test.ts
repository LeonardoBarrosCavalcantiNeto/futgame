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

  it("migração 009: backfill de temporadas e tabelas do sistema mundial", async () => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    db.run("PRAGMA foreign_keys = ON");
    for (const migracao of MIGRACOES.slice(0, 8)) db.exec(migracao);
    db.run(`INSERT INTO competicoes (id, nome, tipo, nivel) VALUES (1, 'Série A', 'LIGA', 1)`);
    db.run(
      `INSERT INTO temporadas (id, competicao_id, ano, status) VALUES (1, 1, 2027, 'EM_ANDAMENTO')`,
    );
    db.run(
      `INSERT INTO clubes (id, nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
       VALUES (1, 'Clube A', 'CLA', '#f00', '#fff', 70, 1)`,
    );

    db.exec(MIGRACOES[8]);

    const temporada = db.exec("SELECT nome, data_inicio, data_fim FROM temporadas WHERE id = 1")[0]
      .values[0];
    expect(temporada).toEqual(["2027", "2027-01-01", "2027-12-31"]);

    db.run(`INSERT INTO confederacoes (id, nome) VALUES ('conmebol', 'CONMEBOL')`);
    db.run(
      `INSERT INTO paises (id, nome, confederacao_id) VALUES ('brasil', 'Brasil', 'conmebol')`,
    );
    db.run(
      `INSERT INTO etapas (id, temporada_id, nome, tipo, sequencia, partidas_por_confronto, quantidade_participantes)
       VALUES ('regular', 1, 'Fase regular', 'liga', 1, 2, 20)`,
    );
    db.run(`INSERT INTO participacoes (clube_id, temporada_id, etapa_id) VALUES (1, 1, 'regular')`);
    expect(() =>
      db.run(
        `INSERT INTO participacoes (clube_id, temporada_id, etapa_id) VALUES (1, 1, 'inexistente')`,
      ),
    ).toThrow();
  });

  it("migração 011 sobre banco populado: preserva dados e impõe código externo único", async () => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    db.run("PRAGMA foreign_keys = ON");
    // Índice 10 = migração 011 (identidade_externa); sobe só até a 010 antes.
    for (const migracao of MIGRACOES.slice(0, 10)) db.exec(migracao);
    db.run(`INSERT INTO competicoes (id, nome, tipo) VALUES (1, 'Série A', 'LIGA')`);
    db.run(
      `INSERT INTO clubes (id, nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id)
       VALUES (1, 'Clube A', 'CLA', '#f00', '#fff', 70, 1)`,
    );
    db.run(
      `INSERT INTO jogadores (id, nome, data_nascimento, nacionalidade, posicao, pe, potencial)
       VALUES (1, 'Fulano', '2000-01-01', 'Brasil', 'ATA', 'D', 80)`,
    );

    db.exec(MIGRACOES[10]);

    // Dados antigos intactos, com codigo nulo (saves format 1 migrados).
    const clube = db.exec("SELECT nome, codigo FROM clubes WHERE id = 1")[0].values[0];
    expect(clube).toEqual(["Clube A", null]);
    const jogador = db.exec("SELECT nome, codigo FROM jogadores WHERE id = 1")[0].values[0];
    expect(jogador).toEqual(["Fulano", null]);

    // Definir código funciona; duplicar não (índice único parcial).
    db.run("UPDATE clubes SET codigo = 'club:brasil:clube-a' WHERE id = 1");
    db.run(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, competicao_id, codigo)
       VALUES ('Clube B', 'CLB', '#00f', '#fff', 60, 1, 'club:brasil:clube-b')`,
    );
    expect(() =>
      db.run("UPDATE clubes SET codigo = 'club:brasil:clube-a' WHERE nome = 'Clube B'"),
    ).toThrow();
    // Nulos repetidos continuam permitidos (saves antigos sem código).
    db.run(
      `INSERT INTO jogadores (nome, data_nascimento, nacionalidade, posicao, pe, potencial)
       VALUES ('Beltrano', '2001-02-02', 'Brasil', 'MC', 'E', 70)`,
    );

    // packs_aplicados com PK por id de manifesto.
    db.run(
      `INSERT INTO packs_aplicados (id, versao, nome, aplicado_em)
       VALUES ('pack:brasil:padrao', '1.0.0', 'Brasil', '2026-12-18')`,
    );
    expect(() =>
      db.run(
        `INSERT INTO packs_aplicados (id, versao, nome, aplicado_em)
         VALUES ('pack:brasil:padrao', '1.1.0', 'Brasil', '2026-12-18')`,
      ),
    ).toThrow();
  });

  it("migração 012 sobre banco populado: país, cidade e estádio sem perder dados", async () => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    db.run("PRAGMA foreign_keys = ON");
    // Índice 11 = migração 012 (identidade_basica_clube); sobe só até a 011 antes.
    for (const migracao of MIGRACOES.slice(0, 11)) db.exec(migracao);
    db.run(`INSERT INTO paises (id, nome, confederacao_id) VALUES ('brasil', 'Brasil', NULL)`);
    db.run(
      `INSERT INTO clubes (id, nome, sigla, cor_primaria, cor_secundaria, reputacao)
       VALUES (1, 'Clube A', 'CLA', '#f00', '#fff', 70)`,
    );

    db.exec(MIGRACOES[11]);

    // Dados antigos intactos, com as colunas novas nulas (saves migrados).
    const clube = db.exec("SELECT nome, pais_id, cidade, estadio_id FROM clubes WHERE id = 1")[0]
      .values[0];
    expect(clube).toEqual(["Clube A", null, null, null]);

    // Estádio reusável: dois clubes podem apontar para a mesma arena (FK de clubes).
    db.run(
      `INSERT INTO estadios (id, nome, cidade, capacidade)
       VALUES ('stadium:brasil:arena-a', 'Arena A', 'Cidade A', 40000)`,
    );
    db.run(
      `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, pais_id, cidade, estadio_id)
       VALUES ('Clube B', 'CLB', '#00f', '#fff', 60, 'brasil', 'Cidade A', 'stadium:brasil:arena-a')`,
    );
    db.run(
      "UPDATE clubes SET estadio_id = 'stadium:brasil:arena-a', pais_id = 'brasil' WHERE id = 1",
    );
    const dividida = db.exec(
      "SELECT COUNT(*) FROM clubes WHERE estadio_id = 'stadium:brasil:arena-a'",
    )[0].values[0][0];
    expect(dividida).toBe(2);

    // FKs: país e estádio inexistentes são rejeitados; capacidade negativa também.
    expect(() =>
      db.run(
        "INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, pais_id) VALUES ('X FC', 'XFC', '#000', '#fff', 50, 'inexistente')",
      ),
    ).toThrow();
    expect(() =>
      db.run(
        `INSERT INTO clubes (nome, sigla, cor_primaria, cor_secundaria, reputacao, estadio_id)
         VALUES ('Y FC', 'YFC', '#000', '#fff', 50, 'stadium:brasil:inexistente')`,
      ),
    ).toThrow();
    expect(() =>
      db.run(
        `INSERT INTO estadios (id, nome, capacidade)
         VALUES ('stadium:brasil:ruim', 'Ruim', -1)`,
      ),
    ).toThrow();
  });

  it("migração 014 sobre banco populado: tipo suico em etapas sem perder dados", async () => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    db.run("PRAGMA foreign_keys = ON");
    // Índice 13 = migração 014 (etapa_suico); sobe só até a 013 antes.
    for (const migracao of MIGRACOES.slice(0, 13)) db.exec(migracao);
    db.run(`INSERT INTO competicoes (nome, tipo) VALUES ('Liga Suíça', 'LIGA')`);
    db.run(`INSERT INTO temporadas (competicao_id, ano) VALUES (1, 2027)`);
    db.run(
      `INSERT INTO etapas (id, temporada_id, nome, tipo, sequencia, partidas_por_confronto, quantidade_participantes)
       VALUES ('regular@1', 1, 'Fase regular', 'liga', 1, 2, 20)`,
    );
    db.run(`INSERT INTO grupos (id, etapa_id, nome) VALUES ('a@1', 'regular@1', 'Grupo A')`);

    db.exec(MIGRACOES[13]);

    // Etapa e grupo antigos intactos após a recriação da tabela.
    expect(db.exec("SELECT tipo FROM etapas WHERE id = 'regular@1'")[0].values).toEqual([["liga"]]);
    expect(db.exec("SELECT nome FROM grupos WHERE id = 'a@1'")[0].values).toEqual([["Grupo A"]]);

    // O tipo novo entra; tipo fora da lista segue rejeitado pelo CHECK.
    db.run(
      `INSERT INTO etapas (id, temporada_id, nome, tipo, sequencia, partidas_por_confronto, quantidade_participantes)
       VALUES ('suico@1', 1, 'Suíço', 'suico', 1, 1, 8)`,
    );
    expect(db.exec("SELECT COUNT(*) FROM etapas WHERE tipo = 'suico'")[0].values[0][0]).toBe(1);
    expect(() =>
      db.run(
        `INSERT INTO etapas (id, temporada_id, nome, tipo, sequencia, partidas_por_confronto, quantidade_participantes)
         VALUES ('x@1', 1, 'X', 'outro', 1, 1, 8)`,
      ),
    ).toThrow();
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
