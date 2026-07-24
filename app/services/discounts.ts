import prisma from "../db.server";
import type { DiscountSetData, DiscountRule, DiscountProduct } from "../types/discount";
import { DISCOUNT_SLOT_COUNT } from "../constants/discounts";
import { createEmptyDiscountData } from "../helpers/discount";

export async function loadDiscountSet(shop: string): Promise<DiscountSetData> {
  const discountSet = await prisma.discountSet.findUnique({
    where: { shop },
    include: { discounts: true },
  });

  if (!discountSet) {
    return {
      id: null,
      discountData: Array.from({ length: DISCOUNT_SLOT_COUNT }, () =>
        createEmptyDiscountData()
      ),
    };
  }

  const normalizedDiscounts = Array.from({ length: DISCOUNT_SLOT_COUNT }).map(
    (_, idx) => {
      const d = discountSet.discounts[idx];
      if (!d) return createEmptyDiscountData();

      return {
        discountTitle: d.discountTitle ?? "",
        products: (d.products as DiscountProduct[]) ?? [],
        discountPercentage: d.discountPercentage ?? null,
        limitToQuantity: d.limitToQuantity ?? null,
        bundleConfig: {
          id: (d.bundleConfig as Record<string, unknown>)?.id ?? "",
          title: (d.bundleConfig as Record<string, unknown>)?.title ?? "",
          enableBundling:
            (d.bundleConfig as Record<string, unknown>)?.enableBundling ?? false,
        },
        pageConfig: {
          enablePageDiscount:
            (d.pageConfig as Record<string, unknown>)?.enablePageDiscount ?? false,
          pageAttribute:
            (d.pageConfig as Record<string, unknown>)?.pageAttribute ?? "",
        },
        giftConfig: {
          enableGiftProduct:
            (d.giftConfig as Record<string, unknown>)?.enableGiftProduct ?? false,
          giftDiscount:
            (d.giftConfig as Record<string, unknown>)?.giftDiscount ?? 0,
          giftProduct:
            (d.giftConfig as Record<string, unknown>)?.giftProduct ?? null,
        },
        enableDiscount: d.enableDiscount ?? false,
        priority: d.priority ?? 0,
      };
    }
  );

  return {
    id: discountSet.id,
    discountData: normalizedDiscounts,
  };
}

export async function saveDiscountRule(
  shop: string,
  index: number,
  discountData: DiscountRule
) {
  await prisma.discountSet.upsert({
    where: { shop },
    update: {},
    create: { shop },
  });

  return prisma.discount.upsert({
    where: {
      parentShop_order: {
        parentShop: shop,
        order: index,
      },
    },
    update: {
      discountTitle: discountData.discountTitle,
      products: discountData.products,
      discountPercentage: discountData.discountPercentage ?? 0,
      limitToQuantity: discountData.limitToQuantity ?? false,
      bundleConfig: discountData.bundleConfig ?? {},
      pageConfig: discountData.pageConfig ?? {},
      giftConfig: discountData.giftConfig ?? {
        enableGiftProduct: false,
        giftDiscount: 0,
        giftProduct: [],
      },
      priority: discountData.priority ?? 1,
      enableDiscount: discountData.enableDiscount ?? false,
    },
    create: {
      order: index,
      discountTitle: discountData.discountTitle,
      products: discountData.products,
      discountPercentage: discountData.discountPercentage ?? 0,
      limitToQuantity: discountData.limitToQuantity ?? false,
      bundleConfig: discountData.bundleConfig ?? {},
      pageConfig: discountData.pageConfig ?? {},
      giftConfig: discountData.giftConfig ?? {
        enableGiftProduct: false,
        giftDiscount: 0,
        giftProduct: [],
      },
      priority: discountData.priority ?? 1,
      enableDiscount: discountData.enableDiscount ?? false,
      parent: {
        connect: { shop },
      },
    },
  });
}

export async function getDiscountRules(shop: string) {
  const discountSet = await prisma.discountSet.findUnique({
    where: { shop },
    include: {
      discounts: {
        orderBy: { order: "asc" },
      },
    },
  });

  return discountSet?.discounts ?? [];
}
