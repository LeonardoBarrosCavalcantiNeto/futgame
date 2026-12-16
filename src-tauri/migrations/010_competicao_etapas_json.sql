-- Etapas do pack guardadas na competição (JSON do formato 2/intermediação):
-- a tabela `etapas` é por temporada e só é materializada na abertura da
-- temporada (servico-temporada), então o molde viaja nesta coluna.
ALTER TABLE competicoes ADD COLUMN etapas_json TEXT;
