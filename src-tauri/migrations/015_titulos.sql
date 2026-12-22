-- Títulos por competição/temporada (8.2B-4): registro persistido do campeão,
-- fonte do histórico de títulos do clube. O título de liga é gravado na
-- virada (1º da mesma classificação que paga a premiação) e o da copa, na
-- final. Idempotente por PK — re-registrar não duplica.
CREATE TABLE titulos (
  clube_id INTEGER NOT NULL REFERENCES clubes(id),
  competicao_id INTEGER NOT NULL REFERENCES competicoes(id),
  temporada_id INTEGER NOT NULL REFERENCES temporadas(id),
  PRIMARY KEY (competicao_id, temporada_id)
);
