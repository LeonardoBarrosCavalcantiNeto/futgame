-- Origem do jogador (9.10): "real" (elenco de fonte verificada) ou "gerado"
-- (procedural do gerador/molde). Nulo em saves/packs antigos = desconhecido.
ALTER TABLE jogadores ADD COLUMN origem TEXT CHECK (origem IN ('real', 'gerado'));
