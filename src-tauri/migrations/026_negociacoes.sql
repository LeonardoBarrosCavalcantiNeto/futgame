-- Thread de negociação das propostas (9.46): cada contraproposta grava a
-- mensagem do treinador e a resposta da CPU; o histórico vive enquanto a
-- proposta estiver pendente (aceita/recusada some com ela da janela).
CREATE TABLE negociacoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  proposta_id INTEGER NOT NULL REFERENCES propostas(id) ON DELETE CASCADE,
  autor TEXT NOT NULL CHECK (autor IN ('CPU','TREINADOR')),
  texto TEXT NOT NULL,
  criada_em TEXT NOT NULL
);
CREATE INDEX idx_negociacoes_proposta ON negociacoes(proposta_id);
