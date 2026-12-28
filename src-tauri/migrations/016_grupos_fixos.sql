-- Grupo fixo do clube declarado no pack (9.6): id do grupo na etapa regular
-- da sua competição (ex.: "a".."p" da Série D regional). Nulo = sem declaração
-- (a abertura sorteia). Preenchido pelo importador; a abertura usa os
-- declarados só quando TODOS os clubes da competição têm grupo (tudo-ou-nada,
-- validado no schema do pack).
ALTER TABLE clubes ADD COLUMN grupo_fixo TEXT;
