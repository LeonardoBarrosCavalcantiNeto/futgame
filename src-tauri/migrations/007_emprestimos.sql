CREATE TABLE emprestimos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  jogador_id INTEGER NOT NULL REFERENCES jogadores(id),
  clube_origem_id INTEGER NOT NULL REFERENCES clubes(id),
  clube_destino_id INTEGER NOT NULL REFERENCES clubes(id),
  data_inicio TEXT NOT NULL,
  data_fim TEXT NOT NULL,
  meses INTEGER NOT NULL CHECK (meses IN (6, 12, 24)),
  opcao_de_compra INTEGER NOT NULL DEFAULT 0 CHECK (opcao_de_compra IN (0,1)),
  valor_opcao INTEGER,
  status TEXT NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO','EXECUTADO','DEVOLVIDO','EXPIRADO'))
);
