-- Declaração de inspeção sanitária nos produtos (só adiciona colunas).
-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "inspectionDeclared" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "inspectionRegistry" VARCHAR(40);


-- Número do registro só faz sentido com a declaração.
ALTER TABLE "Product" ADD CONSTRAINT "Product_inspection_registry_chk"
  CHECK ("inspectionRegistry" IS NULL OR "inspectionDeclared");

-- Categorias "Carnes e aves" e "Peixes". Idempotente: se já existir (nome ou
-- slug), não faz nada.
INSERT INTO "Category" ("id", "name", "slug", "icon", "updatedAt")
SELECT gen_random_uuid(), 'Carnes e aves', 'carnes-e-aves', 'meat', CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "Category" WHERE "slug" = 'carnes-e-aves' OR "name" = 'Carnes e aves'
);

INSERT INTO "Category" ("id", "name", "slug", "icon", "updatedAt")
SELECT gen_random_uuid(), 'Peixes', 'peixes', 'fish', CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "Category" WHERE "slug" = 'peixes' OR "name" = 'Peixes'
);
