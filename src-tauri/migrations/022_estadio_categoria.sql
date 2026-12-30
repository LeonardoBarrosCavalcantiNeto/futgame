-- Categoria ESTADIO (9.20): despesa de ampliação do estádio.
-- Mesmo padrão da 008: recriação da tabela com o CHECK ampliado, dados preservados.
CREATE TABLE financas_nova (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  clube_id INTEGER NOT NULL REFERENCES clubes(id),
  data TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('RECEITA','DESPESA')),
  categoria TEXT NOT NULL CHECK (categoria IN
    ('BILHETERIA','PATROCINIO','PREMIACAO','SALARIO','TRANSFERENCIA','OPERACIONAL','ESTADIO')),
  valor INTEGER NOT NULL,
  descricao TEXT
);
INSERT INTO financas_nova (id, clube_id, data, tipo, categoria, valor, descricao)
  SELECT id, clube_id, data, tipo, categoria, valor, descricao FROM financas;
DROP TABLE financas;
ALTER TABLE financas_nova RENAME TO financas;
CREATE INDEX idx_financas_clube_data ON financas(clube_id, data);
