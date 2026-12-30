-- Tipo ASSISTENCIA em eventos_partida (9.23): mesma recriação das
-- migrações 008/014/022 (SQLite não altera CHECK), dados preservados e
-- colunas da 005 (gravidade/dias de lesão) incluídas.
CREATE TABLE eventos_partida_nova (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  partida_id INTEGER NOT NULL REFERENCES partidas(id) ON DELETE CASCADE,
  minuto INTEGER NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN
    ('GOL','ASSISTENCIA','CARTAO_AMARELO','CARTAO_VERMELHO','LESAO','FALTA','ESCANTEIO','SUBSTITUICAO')),
  jogador_id INTEGER REFERENCES jogadores(id),
  clube_id INTEGER REFERENCES clubes(id),
  gravidade_lesao TEXT,
  dias_lesao INTEGER
);
INSERT INTO eventos_partida_nova (id, partida_id, minuto, tipo, jogador_id, clube_id, gravidade_lesao, dias_lesao)
  SELECT id, partida_id, minuto, tipo, jogador_id, clube_id, gravidade_lesao, dias_lesao FROM eventos_partida;
DROP TABLE eventos_partida;
ALTER TABLE eventos_partida_nova RENAME TO eventos_partida;
CREATE INDEX idx_eventos_partida ON eventos_partida(partida_id);
