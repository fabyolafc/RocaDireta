-- Exclusão de conta pela própria pessoa (só adiciona a coluna).
-- AlterTable
ALTER TABLE "User" ADD COLUMN     "deletedAt" TIMESTAMP(3);

