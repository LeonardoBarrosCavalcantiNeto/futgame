-- Modelo de calendário da competição (9.48): o pack declara por país
-- (`pais.modelo`: ano-civil/europeia) e a importação persiste aqui, por
-- competição. Saves antigos ficam no padrão 'ano-civil' (DEFAULT) — nada
-- muda para eles; o modelo europeu só entra via pack novo.
ALTER TABLE competicoes ADD COLUMN modelo_calendario TEXT NOT NULL DEFAULT 'ano-civil';
