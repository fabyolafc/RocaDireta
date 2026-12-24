-- Aceite dos termos no cadastro (só adiciona colunas, sem mexer em dados).
-- AlterTable
ALTER TABLE "User" ADD COLUMN     "termsAcceptedAt" TIMESTAMP(3),
ADD COLUMN     "termsVersion" VARCHAR(20);

