import prisma from "../db.server.js";

export async function saveDiscountRule(shop, index, discountData) {
console.log("Saving discount rule:", { discountData });


    // Ensure DiscountSet exists (create if missing)
    await prisma.discountSet.upsert({
        where: { shop },
        update: {},
        create: { shop },
    });

    // Upsert Discount into the correct slot
    const updatedDiscount = await prisma.discount.upsert({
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
            giftConfig: discountData.giftConfig ?? { enableGiftProduct: false, giftDiscount: 0, giftProduct: [] },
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
            giftConfig: discountData.giftConfig ?? { enableGiftProduct: false, giftDiscount: 0, giftProduct: [] },
            priority: discountData.priority ?? 1,
            enableDiscount: discountData.enableDiscount ?? false,
            parent: {
                connect: { shop },  // ✅ connect relation
            },
        },
    });


    return updatedDiscount;
}


// Fetch all discount rules for a shop
export async function getDiscountRules(shop) {
  const discountSet = await prisma.discountSet.findUnique({
    where: { shop },
    include: {
      discounts: {
        orderBy: { order: "asc" }, // keep consistent order
      },
    },
  });

  if (!discountSet) {
    return [];
  }

  return discountSet.discounts;
}