-- Regulamento de acesso/rebaixamento da liga (Marco 8, task 8.3): vem do pack
-- (formato 2) e é congelado por temporada em `regras_acesso_rebaixamento` na
-- abertura — cada temporada guarda o regulamento com que nasceu. Colunas
-- nullable: packs formato 1/2 antigos (sem acesso declarado) seguem válidos e
-- continuam no caminho legado (quantidades fixas em código).

ALTER TABLE competicoes ADD COLUMN sobem INTEGER;
ALTER TABLE competicoes ADD COLUMN descem INTEGER;
