ALTER TABLE eventos_partida ADD COLUMN gravidade_lesao TEXT
  CHECK (gravidade_lesao IN ('leve','moderada','grave'));
ALTER TABLE eventos_partida ADD COLUMN dias_lesao INTEGER;
