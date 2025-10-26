export function getSelectedProducts(products, selectedProducts) {
  console.log("getSelectedProducts called with:", selectedProducts);
  return products
    .flatMap((p) => {
      if (p.variants.length === 0) {
        // no variants → match product directly
        const match = selectedProducts?.find((cp) => cp.id === p.id);
        return match ? [{ ...p, quantity: match.quantity || 1 }] : [];
      } else {
        // has variants → check each variant
        return p.variants.map((v) => {
          const match = selectedProducts?.find((cp) => cp.id === v.id);
          return match
            ? { ...v, productTitle: p.title, quantity: match.quantity || 1 }
            : null;
        });
      }
    })
    .filter(Boolean);
}

export function getGiftProduct(products, giftProduct) {
  return products
    .flatMap((p) => {
      if (p.variants.length === 0) {
        // No variants → match product directly
        const isMatch = giftProduct?.id === p.id;
        return isMatch ? [{ ...p, quantity: giftProduct?.quantity || 1 }] : [];
      } else {
        // Has variants → check each variant
        return p.variants.map((v) => {
          const isMatch = giftProduct?.id === v.id;
          return isMatch
            ? { ...v, productTitle: p.title, quantity: giftProduct?.quantity || 1 }
            : null;
        });
      }
    })
    .filter(Boolean);
}


