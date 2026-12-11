-- Fotos guardadas no Postgres. A coluna "url" nunca foi usada pela aplicação
-- (a tabela estava vazia quando esta migration foi criada).

-- DropIndex
DROP INDEX "ProductImage_productId_idx";

-- AlterTable
ALTER TABLE "ProductImage" DROP COLUMN "url",
ADD COLUMN     "data" BYTEA NOT NULL,
ADD COLUMN     "mimeType" VARCHAR(20) NOT NULL,
ADD COLUMN     "sizeBytes" INTEGER NOT NULL;

-- CreateIndex
CREATE INDEX "ProductImage_productId_createdAt_idx" ON "ProductImage"("productId", "createdAt");


-- Adicionado manualmente: só os tipos aceitos e tamanho entre 1 byte e 2 MB.
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_mimeType_chk" CHECK ("mimeType" IN ('image/jpeg', 'image/png', 'image/webp'));
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_size_chk" CHECK ("sizeBytes" > 0 AND "sizeBytes" <= 2097152 AND "sizeBytes" = octet_length("data"));
