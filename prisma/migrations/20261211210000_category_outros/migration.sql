-- Categoria "Outros": para o que não se encaixa nas categorias existentes
-- (mudas, flores, cogumelos...). Lista de categorias continua fixa e
-- curada pela plataforma; ver README, seção de categorias.
--
-- Idempotente: se "Outros" já existir (nome ou slug), não faz nada.
INSERT INTO "Category" ("id", "name", "slug", "icon", "updatedAt")
SELECT gen_random_uuid(), 'Outros', 'outros', 'puzzle', CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "Category" WHERE "slug" = 'outros' OR "name" = 'Outros'
);
