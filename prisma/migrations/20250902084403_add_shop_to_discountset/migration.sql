/*
  Warnings:

  - You are about to drop the column `parentId` on the `Discount` table. All the data in the column will be lost.
  - The primary key for the `DiscountSet` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `id` on the `DiscountSet` table. All the data in the column will be lost.
  - Added the required column `parentShop` to the `Discount` table without a default value. This is not possible if the table is not empty.
  - Added the required column `shop` to the `DiscountSet` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Discount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "parentShop" TEXT NOT NULL,
    "discountTitle" TEXT NOT NULL,
    "products" JSONB NOT NULL,
    "discountPercentage" INTEGER NOT NULL DEFAULT 0,
    "limitToQuantity" BOOLEAN NOT NULL DEFAULT false,
    "enableBundling" BOOLEAN NOT NULL DEFAULT false,
    "bundleConfig" JSONB NOT NULL,
    "enablePageDiscount" BOOLEAN NOT NULL DEFAULT false,
    "pageConfig" JSONB NOT NULL,
    "giftConfig" JSONB,
    CONSTRAINT "Discount_parentShop_fkey" FOREIGN KEY ("parentShop") REFERENCES "DiscountSet" ("shop") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Discount" ("bundleConfig", "discountPercentage", "discountTitle", "enableBundling", "enablePageDiscount", "giftConfig", "id", "limitToQuantity", "pageConfig", "products") SELECT "bundleConfig", "discountPercentage", "discountTitle", "enableBundling", "enablePageDiscount", "giftConfig", "id", "limitToQuantity", "pageConfig", "products" FROM "Discount";
DROP TABLE "Discount";
ALTER TABLE "new_Discount" RENAME TO "Discount";
CREATE TABLE "new_DiscountSet" (
    "shop" TEXT NOT NULL PRIMARY KEY
);
DROP TABLE "DiscountSet";
ALTER TABLE "new_DiscountSet" RENAME TO "DiscountSet";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
