import prisma from "../db.server.js";

export async function loadDiscountSet(shop) {
  // 1. Get discount set from DB
  const discountSet = await prisma.discountSet.findUnique({
    where: { shop },
    include: { discounts: true },
  });

  // 2. Default empty structure
  const emptyDiscount = {
    discountTitle: "",
    products: [],
    discountPercentage: null,
    limitToQuantity: null,
    bundleConfig: {
      id: "",
      title: "",
      enableBundling: false,
    },
    pageConfig: {
      enablePageDiscount: false,
      pageAttribute: "",
    },
    giftConfig: {
      enableGiftProduct: false,
      giftDiscount: 0,
      giftProduct: null,
    },
    enableDiscount: false,
    priority: 0,
  };

  if (!discountSet) {
    return {
      id: null,
      discountData: Array.from({ length: 5 }).map(() => ({ ...emptyDiscount })),
    };
  }

  // 3. Normalize to exactly 5 slots
  const normalizedDiscounts = Array.from({ length: 5 }).map((_, idx) => {
    const d = discountSet.discounts[idx];
    return d
      ? {
          discountTitle: d.discountTitle ?? "",
          products: d.products ?? [],
          discountPercentage: d.discountPercentage ?? null,
          limitToQuantity: d.limitToQuantity ?? null,
          bundleConfig: d.bundleConfig ?? {
            id: "",
            title: "",
            enableBundling: false,
          },
          pageConfig: d.pageConfig ?? {
            enablePageDiscount: false,
            pageAttribute: "",
          },
          giftConfig: {
            enableGiftProduct: d.giftConfig?.enableGiftProduct ?? false,
            giftDiscount: d.giftConfig?.giftDiscount ?? 0,
            giftProduct: d.giftConfig?.giftProduct ?? null,
          },
          enableDiscount: d.enableDiscount ?? false,
          priority: d.priority ?? 0,
        }
      : { ...emptyDiscount };
  });

  // 4. Return normalized response
  return {
    id: discountSet.id,
    discountData: normalizedDiscounts,
  };
}
