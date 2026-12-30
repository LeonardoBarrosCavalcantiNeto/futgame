-- Inscrição do clube no estadual (9.40): o atalho `competicao_id` é a
-- DIVISÃO do clube (formato 1, vínculo único); o estadual é um campeonato
-- paralelo e precisa do próprio vínculo, declarado no pack pelo nome.
ALTER TABLE clubes ADD COLUMN estadual TEXT;
