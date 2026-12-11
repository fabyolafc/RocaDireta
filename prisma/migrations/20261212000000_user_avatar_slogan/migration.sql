-- AlterTable
ALTER TABLE "ProducerProfile" ADD COLUMN     "slogan" VARCHAR(80);

-- CreateTable
CREATE TABLE "UserAvatar" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "mimeType" VARCHAR(20) NOT NULL,
    "data" BYTEA NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserAvatar_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserAvatar_userId_key" ON "UserAvatar"("userId");

-- AddForeignKey
ALTER TABLE "UserAvatar" ADD CONSTRAINT "UserAvatar_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Mesmas garantias das fotos de produto: só JPEG/PNG/WebP, até 2 MB, tamanho coerente.
ALTER TABLE "UserAvatar" ADD CONSTRAINT "UserAvatar_mimeType_chk" CHECK ("mimeType" IN ('image/jpeg', 'image/png', 'image/webp'));
ALTER TABLE "UserAvatar" ADD CONSTRAINT "UserAvatar_size_chk" CHECK ("sizeBytes" > 0 AND "sizeBytes" <= 2097152 AND "sizeBytes" = octet_length("data"));
