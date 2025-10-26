/*
  Warnings:

  - You are about to drop the `DiscountSettings` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "DiscountSettings";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "DiscountSet" (
    "id" TEXT NOT NULL PRIMARY KEY
);

-- CreateTable
CREATE TABLE "Discount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "parentId" TEXT NOT NULL,
    "discountTitle" TEXT NOT NULL,
    "products" JSONB NOT NULL,
    "discountPercentage" INTEGER NOT NULL DEFAULT 0,
    "limitToQuantity" BOOLEAN NOT NULL DEFAULT false,
    "enableBundling" BOOLEAN NOT NULL DEFAULT false,
    "bundleConfig" JSONB NOT NULL,
    "enablePageDiscount" BOOLEAN NOT NULL DEFAULT false,
    "pageConfig" JSONB NOT NULL,
    "giftConfig" JSONB,
    CONSTRAINT "Discount_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "DiscountSet" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
