-- Tipo ESTADUAL em competicoes + destino da classificacao (9.27): estadual
-- e campeonato (nao divisao) cuja classificacao da vaga na liga indicada
-- (`classifica_para`, quantidade no `sobem` ja existente) a quem esta sem
-- divisao. Mesma recriacao das migracoes 008/014/022 (SQLite nao altera
-- CHECK), com FK desligado porque competicoes e pai de temporadas/clubes.
PRAGMA foreign_keys = OFF;

CREATE TABLE competicoes_nova (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('LIGA','COPA','ESTADUAL')),
  nivel INTEGER,
  formato_id TEXT,
  pais_id TEXT,
  confederacao_id TEXT,
  organizador_id TEXT,
  etapas_json TEXT,
  sobem INTEGER,
  descem INTEGER,
  classifica_para TEXT,
  genero TEXT NOT NULL DEFAULT 'masculino',
  profissional INTEGER NOT NULL DEFAULT 1 CHECK (profissional IN (0,1)),
  ativa INTEGER NOT NULL DEFAULT 1 CHECK (ativa IN (0,1)),
  verificacao TEXT NOT NULL DEFAULT 'pendente-de-verificacao'
);
INSERT INTO competicoes_nova (id, nome, tipo, nivel, formato_id, pais_id, confederacao_id, organizador_id, etapas_json, sobem, descem, genero, profissional, ativa, verificacao)
  SELECT id, nome, tipo, nivel, formato_id, pais_id, confederacao_id, organizador_id, etapas_json, sobem, descem, genero, profissional, ativa, verificacao FROM competicoes;
DROP TABLE competicoes;
ALTER TABLE competicoes_nova RENAME TO competicoes;

PRAGMA foreign_keys = ON;
PRAGMA foreign_key_check;
