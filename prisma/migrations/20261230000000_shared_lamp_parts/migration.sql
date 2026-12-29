-- CreateEnum
CREATE TYPE "LampPartKind" AS ENUM ('SHADE', 'STEM', 'FINISH');

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "customizable" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "LampPart" (
    "id" TEXT NOT NULL,
    "kind" "LampPartKind" NOT NULL,
    "name" TEXT NOT NULL,
    "extra" INTEGER NOT NULL,
    "stock" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "profile" TEXT NOT NULL,
    "color" TEXT,

    CONSTRAINT "LampPart_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminBootstrap" (
    "id" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminBootstrap_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LampPart_kind_active_name_idx" ON "LampPart"("kind", "active", "name");

ALTER TABLE "LampPart" ADD CONSTRAINT "LampPart_stock_nonnegative" CHECK ("stock" >= 0);
ALTER TABLE "LampPart" ADD CONSTRAINT "LampPart_extra_nonnegative" CHECK ("extra" >= 0);

INSERT INTO "LampPart" ("id", "kind", "name", "extra", "stock", "profile", "color") VALUES
    ('dome', 'SHADE', 'Linen dome', 0, 100, 'dome', NULL),
    ('cone', 'SHADE', 'Tapered shade', 2000, 100, 'cone', NULL),
    ('orbit', 'SHADE', 'Opal globe', 4500, 100, 'orbit', NULL),
    ('disc', 'SHADE', 'Layered disc', 3000, 100, 'disc', NULL),
    ('short', 'STEM', 'Low column', 0, 100, 'short', NULL),
    ('tall', 'STEM', 'Tall column', 2500, 100, 'tall', NULL),
    ('arc', 'STEM', 'Curved stem', 4000, 100, 'arc', NULL),
    ('umber', 'FINISH', 'Burnt umber', 0, 100, 'finish', '#755142'),
    ('ivory', 'FINISH', 'Soft ivory', 0, 100, 'finish', '#ded0b9'),
    ('bronze', 'FINISH', 'Aged bronze', 2500, 100, 'finish', '#a78656'),
    ('charcoal', 'FINISH', 'Charcoal', 0, 100, 'finish', '#33302c');
