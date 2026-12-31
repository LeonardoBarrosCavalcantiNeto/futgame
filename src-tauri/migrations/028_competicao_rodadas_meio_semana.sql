-- Rodadas no meio de semana por competição (9.60): o pack declara
-- `rodadasMeioSemana` (ex.: Championship, 46 rodadas) e a importação persiste
-- aqui. DEFAULT 0 mantém o ritmo semanal dos saves/packs atuais.
ALTER TABLE competicoes ADD COLUMN rodadas_meio_semana INTEGER NOT NULL DEFAULT 0;
