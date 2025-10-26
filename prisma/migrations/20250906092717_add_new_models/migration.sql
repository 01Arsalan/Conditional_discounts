/*
  Warnings:

  - You are about to drop the column `enableBundling` on the `Discount` table. All the data in the column will be lost.
  - You are about to drop the column `enablePageDiscount` on the `Discount` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Discount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "order" INTEGER NOT NULL,
    "parentShop" TEXT NOT NULL,
    "discountTitle" TEXT NOT NULL,
    "products" JSONB NOT NULL,
    "discountPercentage" INTEGER NOT NULL DEFAULT 0,
    "limitToQuantity" BOOLEAN NOT NULL DEFAULT false,
    "bundleConfig" JSONB NOT NULL,
    "pageConfig" JSONB NOT NULL,
    "giftConfig" JSONB,
    "enableDiscount" BOOLEAN NOT NULL DEFAULT false,
    "priority" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "Discount_parentShop_fkey" FOREIGN KEY ("parentShop") REFERENCES "DiscountSet" ("shop") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Discount" ("bundleConfig", "discountPercentage", "discountTitle", "enableDiscount", "giftConfig", "id", "limitToQuantity", "order", "pageConfig", "parentShop", "priority", "products") SELECT "bundleConfig", "discountPercentage", "discountTitle", "enableDiscount", "giftConfig", "id", "limitToQuantity", "order", "pageConfig", "parentShop", "priority", "products" FROM "Discount";
DROP TABLE "Discount";
ALTER TABLE "new_Discount" RENAME TO "Discount";
CREATE UNIQUE INDEX "Discount_parentShop_order_key" ON "Discount"("parentShop", "order");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
