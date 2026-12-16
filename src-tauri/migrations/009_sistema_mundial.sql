-- Sistema mundial de competições (Marco 7, task 7.1): países, confederações,
-- competições generalizadas, temporadas com datas próprias, etapas, grupos,
-- participações por competição/temporada e regras como dados.
-- As colunas novas são opcionais/nullable para saves e packs do formato 1
-- continuarem válidos; temporadas existentes ganham nome/datas por backfill.

CREATE TABLE confederacoes (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL
);

CREATE TABLE paises (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  confederacao_id TEXT REFERENCES confederacoes(id)
);

ALTER TABLE competicoes ADD COLUMN formato_id TEXT;
ALTER TABLE competicoes ADD COLUMN pais_id TEXT REFERENCES paises(id);
ALTER TABLE competicoes ADD COLUMN confederacao_id TEXT REFERENCES confederacoes(id);
ALTER TABLE competicoes ADD COLUMN organizador_id TEXT;
ALTER TABLE competicoes ADD COLUMN genero TEXT NOT NULL DEFAULT 'masculino'
  CHECK (genero IN ('masculino','feminino','misto'));
ALTER TABLE competicoes ADD COLUMN profissional INTEGER NOT NULL DEFAULT 1 CHECK (profissional IN (0,1));
ALTER TABLE competicoes ADD COLUMN ativa INTEGER NOT NULL DEFAULT 1 CHECK (ativa IN (0,1));
ALTER TABLE competicoes ADD COLUMN verificacao TEXT NOT NULL DEFAULT 'pendente-de-verificacao'
  CHECK (verificacao IN ('verificado','nao-publicado','nao-se-aplica','pendente-de-verificacao'));

ALTER TABLE temporadas ADD COLUMN nome TEXT;
ALTER TABLE temporadas ADD COLUMN data_inicio TEXT;
ALTER TABLE temporadas ADD COLUMN data_fim TEXT;
ALTER TABLE temporadas ADD COLUMN fonte_regulamento_url TEXT;
ALTER TABLE temporadas ADD COLUMN versao_regulamento_data TEXT;
UPDATE temporadas SET
  nome = CAST(ano AS TEXT),
  data_inicio = CAST(ano AS TEXT) || '-01-01',
  data_fim = CAST(ano AS TEXT) || '-12-31';

CREATE TABLE etapas (
  id TEXT PRIMARY KEY,
  temporada_id INTEGER NOT NULL REFERENCES temporadas(id),
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('liga','grupo','mata-mata','playoff','final')),
  sequencia INTEGER NOT NULL,
  partidas_por_confronto INTEGER NOT NULL CHECK (partidas_por_confronto IN (1,2)),
  mando_invertido INTEGER NOT NULL DEFAULT 0 CHECK (mando_invertido IN (0,1)),
  quantidade_participantes INTEGER NOT NULL,
  pontos_vitoria INTEGER NOT NULL DEFAULT 3,
  pontos_empate INTEGER NOT NULL DEFAULT 1,
  pontos_derrota INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE grupos (
  id TEXT PRIMARY KEY,
  etapa_id TEXT NOT NULL REFERENCES etapas(id),
  nome TEXT NOT NULL
);

-- Participação por competição/temporada/etapa: um clube pode disputar liga,
-- copa e continental no mesmo ano. `clubes.competicao_id` segue como a
-- divisão nacional atual (atalho de leitura), não como vínculo único.
CREATE TABLE participacoes (
  clube_id INTEGER NOT NULL REFERENCES clubes(id),
  temporada_id INTEGER NOT NULL REFERENCES temporadas(id),
  etapa_id TEXT NOT NULL REFERENCES etapas(id),
  grupo_id TEXT REFERENCES grupos(id),
  PRIMARY KEY (clube_id, temporada_id, etapa_id)
);

CREATE TABLE regras_classificacao (
  id TEXT PRIMARY KEY,
  temporada_origem_id INTEGER NOT NULL REFERENCES temporadas(id),
  temporada_destino_id INTEGER NOT NULL REFERENCES temporadas(id),
  origem TEXT NOT NULL,
  etapa_destino_id TEXT NOT NULL REFERENCES etapas(id),
  quantidade_vagas INTEGER NOT NULL,
  tipo_entrada TEXT NOT NULL CHECK (tipo_entrada IN ('direta','preliminar')),
  prioridade INTEGER NOT NULL,
  redistribuicao_id TEXT
);

CREATE TABLE regras_acesso_rebaixamento (
  temporada_id INTEGER PRIMARY KEY REFERENCES temporadas(id),
  promovidos_diretos INTEGER NOT NULL DEFAULT 0,
  rebaixados_diretos INTEGER NOT NULL DEFAULT 0,
  participantes_playoff_acesso INTEGER NOT NULL DEFAULT 0,
  participantes_playoff_permanencia INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE regras_desempate (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  etapa_id TEXT NOT NULL REFERENCES etapas(id),
  prioridade INTEGER NOT NULL,
  criterio TEXT NOT NULL,
  escopo TEXT NOT NULL CHECK (escopo IN ('geral','confronto-direto')),
  direcao TEXT NOT NULL CHECK (direcao IN ('asc','desc'))
);

CREATE TABLE regras_premiacao (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  temporada_id INTEGER NOT NULL REFERENCES temporadas(id),
  etapa_id TEXT REFERENCES etapas(id),
  evento TEXT NOT NULL,
  valor INTEGER NOT NULL,
  moeda TEXT NOT NULL DEFAULT 'BRL',
  condicoes TEXT
);
