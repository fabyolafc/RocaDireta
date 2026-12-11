-- CreateEnum
CREATE TYPE "Role" AS ENUM ('PRODUCER', 'BUYER', 'ADMIN');

-- CreateEnum
CREATE TYPE "Unit" AS ENUM ('KG', 'G', 'UNIT', 'DOZEN', 'BUNCH', 'BOX', 'SACK', 'LITER');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "DemandStatus" AS ENUM ('OPEN', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DemandFrequency" AS ENUM ('ONCE', 'WEEKLY', 'BIWEEKLY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "InterestStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "phone" VARCHAR(20),
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "city" VARCHAR(120) NOT NULL,
    "state" CHAR(2) NOT NULL,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProducerProfile" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "farmName" VARCHAR(120) NOT NULL,
    "description" VARCHAR(2000),
    "productionType" VARCHAR(120),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProducerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "slug" VARCHAR(60) NOT NULL,
    "icon" VARCHAR(40),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" UUID NOT NULL,
    "producerId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(2000),
    "quantity" DECIMAL(12,3) NOT NULL,
    "unit" "Unit" NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "availableDate" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deliveryAvailable" BOOLEAN NOT NULL DEFAULT false,
    "pickupAvailable" BOOLEAN NOT NULL DEFAULT true,
    "status" "ProductStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductImage" (
    "id" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "url" VARCHAR(500) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Demand" (
    "id" UUID NOT NULL,
    "buyerId" UUID NOT NULL,
    "productName" VARCHAR(120) NOT NULL,
    "categoryId" UUID,
    "quantity" DECIMAL(12,3) NOT NULL,
    "unit" "Unit" NOT NULL,
    "maxPrice" DECIMAL(12,2),
    "neededUntil" DATE NOT NULL,
    "frequency" "DemandFrequency" NOT NULL DEFAULT 'ONCE',
    "deliveryCity" VARCHAR(120) NOT NULL,
    "deliveryState" CHAR(2) NOT NULL,
    "notes" VARCHAR(1000),
    "status" "DemandStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Demand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DemandInterest" (
    "id" UUID NOT NULL,
    "demandId" UUID NOT NULL,
    "producerId" UUID NOT NULL,
    "productId" UUID,
    "quantityOffered" DECIMAL(12,3) NOT NULL,
    "priceOffered" DECIMAL(12,2) NOT NULL,
    "message" VARCHAR(1000),
    "status" "InterestStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DemandInterest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_state_city_idx" ON "User"("state", "city");

-- CreateIndex
CREATE UNIQUE INDEX "ProducerProfile_userId_key" ON "ProducerProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");

-- CreateIndex
CREATE INDEX "Product_status_categoryId_idx" ON "Product"("status", "categoryId");

-- CreateIndex
CREATE INDEX "Product_producerId_status_idx" ON "Product"("producerId", "status");

-- CreateIndex
CREATE INDEX "ProductImage_productId_idx" ON "ProductImage"("productId");

-- CreateIndex
CREATE INDEX "Demand_status_deliveryState_deliveryCity_idx" ON "Demand"("status", "deliveryState", "deliveryCity");

-- CreateIndex
CREATE INDEX "Demand_status_categoryId_idx" ON "Demand"("status", "categoryId");

-- CreateIndex
CREATE INDEX "Demand_buyerId_status_idx" ON "Demand"("buyerId", "status");

-- CreateIndex
CREATE INDEX "DemandInterest_producerId_status_idx" ON "DemandInterest"("producerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "DemandInterest_demandId_producerId_key" ON "DemandInterest"("demandId", "producerId");

-- AddForeignKey
ALTER TABLE "ProducerProfile" ADD CONSTRAINT "ProducerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_producerId_fkey" FOREIGN KEY ("producerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Demand" ADD CONSTRAINT "Demand_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Demand" ADD CONSTRAINT "Demand_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemandInterest" ADD CONSTRAINT "DemandInterest_demandId_fkey" FOREIGN KEY ("demandId") REFERENCES "Demand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemandInterest" ADD CONSTRAINT "DemandInterest_producerId_fkey" FOREIGN KEY ("producerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemandInterest" ADD CONSTRAINT "DemandInterest_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Adicionado manualmente: restrições de valor que o Prisma não expressa.
-- Reforçam no banco as validações que a API também faz com Zod.
-- ---------------------------------------------------------------------------

ALTER TABLE "User" ADD CONSTRAINT "User_email_normalized_chk" CHECK ("email" = lower(btrim("email")));
ALTER TABLE "User" ADD CONSTRAINT "User_state_chk" CHECK ("state" ~ '^[A-Z]{2}$');
ALTER TABLE "User" ADD CONSTRAINT "User_latitude_chk" CHECK ("latitude" IS NULL OR "latitude" BETWEEN -90 AND 90);
ALTER TABLE "User" ADD CONSTRAINT "User_longitude_chk" CHECK ("longitude" IS NULL OR "longitude" BETWEEN -180 AND 180);
ALTER TABLE "User" ADD CONSTRAINT "User_coordinates_pair_chk" CHECK (("latitude" IS NULL) = ("longitude" IS NULL));

ALTER TABLE "Product" ADD CONSTRAINT "Product_quantity_chk" CHECK ("quantity" >= 0);
ALTER TABLE "Product" ADD CONSTRAINT "Product_price_chk" CHECK ("price" > 0);
ALTER TABLE "Product" ADD CONSTRAINT "Product_fulfillment_chk" CHECK ("deliveryAvailable" OR "pickupAvailable");

ALTER TABLE "Demand" ADD CONSTRAINT "Demand_quantity_chk" CHECK ("quantity" > 0);
ALTER TABLE "Demand" ADD CONSTRAINT "Demand_maxPrice_chk" CHECK ("maxPrice" IS NULL OR "maxPrice" > 0);
ALTER TABLE "Demand" ADD CONSTRAINT "Demand_deliveryState_chk" CHECK ("deliveryState" ~ '^[A-Z]{2}$');

ALTER TABLE "DemandInterest" ADD CONSTRAINT "DemandInterest_quantity_chk" CHECK ("quantityOffered" > 0);
ALTER TABLE "DemandInterest" ADD CONSTRAINT "DemandInterest_price_chk" CHECK ("priceOffered" > 0);

-- ---------------------------------------------------------------------------
-- Dados de referência: categorias iniciais (não são dados de demonstração).
-- Mudanças futuras na lista devem vir em novas migrations.
-- ---------------------------------------------------------------------------

INSERT INTO "Category" ("id", "name", "slug", "icon", "updatedAt") VALUES
  (gen_random_uuid(), 'Hortaliças', 'hortalicas', 'leaf', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Frutas', 'frutas', 'apple', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Legumes e raízes', 'legumes-e-raizes', 'carrot', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Grãos e cereais', 'graos-e-cereais', 'wheat', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Ovos', 'ovos', 'egg', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Laticínios', 'laticinios', 'milk', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Mel e derivados', 'mel-e-derivados', 'droplet', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Ervas e temperos', 'ervas-e-temperos', 'sprout', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Processados artesanais', 'processados-artesanais', 'package', CURRENT_TIMESTAMP);
