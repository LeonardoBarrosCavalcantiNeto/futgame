-- Identidade básica do clube (Marco 8, task 8.2A): país, cidade e estádio
-- como dados permanentes do clube — sem a divisão como propriedade (a divisão
-- vira derivada das participações na 8.2B). Colunas nullable: saves e packs
-- formato 1/2 antigos continuam válidos. O estádio é entidade própria com id
-- estável de pack (código externo) e é reusável por N clubes (clássicos que
-- dividem arena): o vínculo aponta de clubes para estadios.

ALTER TABLE clubes ADD COLUMN pais_id TEXT REFERENCES paises(id);
ALTER TABLE clubes ADD COLUMN cidade TEXT;

CREATE TABLE estadios (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  cidade TEXT,
  capacidade INTEGER CHECK (capacidade IS NULL OR capacidade >= 0)
);

ALTER TABLE clubes ADD COLUMN estadio_id TEXT REFERENCES estadios(id);
