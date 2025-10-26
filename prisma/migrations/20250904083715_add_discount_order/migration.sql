/*
  Warnings:

  - Added the required column `order` to the `Discount` table without a default value. This is not possible if the table is not empty.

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
    "enableBundling" BOOLEAN NOT NULL DEFAULT false,
    "bundleConfig" JSONB NOT NULL,
    "enablePageDiscount" BOOLEAN NOT NULL DEFAULT false,
    "pageConfig" JSONB NOT NULL,
    "giftConfig" JSONB,
    CONSTRAINT "Discount_parentShop_fkey" FOREIGN KEY ("parentShop") REFERENCES "DiscountSet" ("shop") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Discount" ("bundleConfig", "discountPercentage", "discountTitle", "enableBundling", "enablePageDiscount", "giftConfig", "id", "limitToQuantity", "pageConfig", "parentShop", "products") SELECT "bundleConfig", "discountPercentage", "discountTitle", "enableBundling", "enablePageDiscount", "giftConfig", "id", "limitToQuantity", "pageConfig", "parentShop", "products" FROM "Discount";
DROP TABLE "Discount";
ALTER TABLE "new_Discount" RENAME TO "Discount";
CREATE UNIQUE INDEX "Discount_parentShop_order_key" ON "Discount"("parentShop", "order");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
