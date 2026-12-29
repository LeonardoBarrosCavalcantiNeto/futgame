-- Propostas da CPU (9.14): clubes rivais propõem comprar/emprestar jogadores
-- do clube do treinador na janela; pendentes expiram no fim da janela.
CREATE TABLE propostas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  jogador_id INTEGER NOT NULL REFERENCES jogadores(id),
  clube_proponente_id INTEGER NOT NULL REFERENCES clubes(id),
  clube_destinatario_id INTEGER NOT NULL REFERENCES clubes(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('TRANSFERENCIA', 'EMPRESTIMO')),
  valor INTEGER NOT NULL DEFAULT 0,
  salario INTEGER NOT NULL DEFAULT 0,
  meses INTEGER,
  com_opcao INTEGER NOT NULL DEFAULT 0,
  valor_opcao INTEGER,
  status TEXT NOT NULL DEFAULT 'PENDENTE'
    CHECK (status IN ('PENDENTE', 'ACEITA', 'RECUSADA', 'EXPIRADA')),
  data_janela TEXT NOT NULL,
  data_expiracao TEXT NOT NULL,
  criada_em TEXT NOT NULL
);

-- Sinalizar para vender/emprestar aumenta a chance de proposta da CPU (9.14).
ALTER TABLE jogadores ADD COLUMN sinalizado_venda INTEGER NOT NULL DEFAULT 0;
