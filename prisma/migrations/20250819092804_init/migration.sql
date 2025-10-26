-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "scope" TEXT,
    "expires" DATETIME,
    "accessToken" TEXT NOT NULL,
    "userId" BIGINT,
    "firstName" TEXT,
    "lastName" TEXT,
    "email" TEXT,
    "accountOwner" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT,
    "collaborator" BOOLEAN DEFAULT false,
    "emailVerified" BOOLEAN DEFAULT false
);

-- CreateTable
CREATE TABLE "DiscountSettings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "discountCode" TEXT NOT NULL,
    "pageUrl" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "ConditionalDiscount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "products" JSONB NOT NULL,
    "discountPercentage" INTEGER NOT NULL DEFAULT 0,
    "limitToQuantity" BOOLEAN NOT NULL DEFAULT false,
    "enableBundling" BOOLEAN NOT NULL DEFAULT false,
    "bundleData" JSONB NOT NULL,
    "enablePageBasedDiscount" BOOLEAN NOT NULL DEFAULT false,
    "sourcePage" TEXT,
    "giftData" JSONB
);
