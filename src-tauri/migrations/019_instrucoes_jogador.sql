-- Instruções individuais (9.17): desvio de linha por jogador na cena 2D.
-- Uma instrução por jogador; ausente = sem instrução (comportamento padrão).
CREATE TABLE instrucoes_jogador (
  jogador_id INTEGER PRIMARY KEY REFERENCES jogadores(id) ON DELETE CASCADE,
  instrucao TEXT NOT NULL CHECK (instrucao IN ('adiantado', 'segurado'))
);
