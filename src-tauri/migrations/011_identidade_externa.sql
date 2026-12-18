-- Identidade externa estável (Marco 8, task 8.1): código externo único por
-- entidade (contrato do pack: club:<pais>:<slug> e player:<slug>) e registro
-- dos packs aplicados por slot. Colunas nullable: saves e packs formato 1/2
-- antigos (sem codigo) seguem válidos — a unicidade só alcança quem tem código.

ALTER TABLE clubes ADD COLUMN codigo TEXT;
CREATE UNIQUE INDEX idx_clubes_codigo ON clubes (codigo) WHERE codigo IS NOT NULL;

ALTER TABLE jogadores ADD COLUMN codigo TEXT;
CREATE UNIQUE INDEX idx_jogadores_codigo ON jogadores (codigo) WHERE codigo IS NOT NULL;

-- Manifesto do pack que gerou o slot (8.1c grava na criação da carreira).
CREATE TABLE packs_aplicados (
  id TEXT PRIMARY KEY,
  versao TEXT NOT NULL,
  nome TEXT NOT NULL,
  checksum TEXT,
  aplicado_em TEXT NOT NULL
);
