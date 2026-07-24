export const DISCOUNT_SLOT_COUNT = 5;
export const DISCOUNT_PERCENTAGE_MAX = 100;
export const PRIORITY_MIN = 1;
export const PRIORITY_MAX = 5;
export const PRODUCT_SELECTION_LIMIT = 5;
export const GIFT_SELECTION_LIMIT = 1;

export const SHOPIFY_API_VERSION = "2024-07";
export const CART_TRANSFORM_FUNCTION_ID = "11b55f24-4f61-4dd6-a295-56410a93649e";

export const METAFIELD_NAMESPACE = "cart_transform";
export const METAFIELD_KEY = "discount_conditions";
export const SHOP_METAFIELD_NAMESPACE = "conditional_discounts";
export const SHOP_METAFIELD_KEY = "rules";

export const BUNDLE_HANDLE_PREFIX = "conditional-bundle-wrapper";

export const DEFAULT_DISCOUNT_DATA = {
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
