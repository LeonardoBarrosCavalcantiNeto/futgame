-- Contrato de patrocínio (9.19): um patrocinador ativo por clube, com valor
-- mensal e vigência. Renovado na virada quando vencido (valor pela reputação
-- com fator da posição final). Sem linha = fallback pela fórmula (saves antigos).
CREATE TABLE patrocinios (
  clube_id INTEGER PRIMARY KEY REFERENCES clubes(id) ON DELETE CASCADE,
  valor_mensal INTEGER NOT NULL,
  data_inicio TEXT NOT NULL,
  data_fim TEXT NOT NULL
);
