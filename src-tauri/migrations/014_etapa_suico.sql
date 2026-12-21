-- Etapa suíça (8.4-4): o CHECK de `etapas.tipo` da 009 não aceita 'suico'.
-- SQLite não altera CHECK: recria a tabela com o tipo novo, copiando as
-- linhas (ids e referências de grupos/participações seguem os mesmos).

PRAGMA foreign_keys = OFF;

CREATE TABLE etapas_nova (
  id TEXT PRIMARY KEY,
  temporada_id INTEGER NOT NULL REFERENCES temporadas(id),
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('liga','grupo','mata-mata','playoff','final','suico')),
  sequencia INTEGER NOT NULL,
  partidas_por_confronto INTEGER NOT NULL CHECK (partidas_por_confronto IN (1,2)),
  mando_invertido INTEGER NOT NULL DEFAULT 0 CHECK (mando_invertido IN (0,1)),
  quantidade_participantes INTEGER NOT NULL,
  pontos_vitoria INTEGER NOT NULL DEFAULT 3,
  pontos_empate INTEGER NOT NULL DEFAULT 1,
  pontos_derrota INTEGER NOT NULL DEFAULT 0
);

INSERT INTO etapas_nova (
  id, temporada_id, nome, tipo, sequencia, partidas_por_confronto, mando_invertido,
  quantidade_participantes, pontos_vitoria, pontos_empate, pontos_derrota
)
SELECT
  id, temporada_id, nome, tipo, sequencia, partidas_por_confronto, mando_invertido,
  quantidade_participantes, pontos_vitoria, pontos_empate, pontos_derrota
FROM etapas;

DROP TABLE etapas;
ALTER TABLE etapas_nova RENAME TO etapas;

PRAGMA foreign_keys = ON;
PRAGMA foreign_key_check;
