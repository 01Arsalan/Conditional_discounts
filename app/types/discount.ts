export interface DiscountProduct {
  id: string | number;
  title?: string;
  image?: string;
  price?: string;
  quantity: number;
  productTitle?: string;
  variants?: ProductVariant[];
}

export interface ProductVariant {
  id: string | number;
  title: string;
  price: string;
  image?: string;
}

export interface NormalizedProduct {
  id: string | number;
  title: string;
  image?: string;
  price?: string;
  variants: ProductVariant[];
}

export interface BundleConfig {
  enableBundling: boolean;
  title: string;
  id: string | null;
  variantId?: string | null;
}

export interface PageConfig {
  enablePageDiscount: boolean;
  pageAttribute: string;
}

export interface GiftConfig {
  enableGiftProduct: boolean;
  giftDiscount: number;
  giftProduct: DiscountProduct | null;
}

export interface DiscountData {
  discountTitle: string;
  products: DiscountProduct[];
  discountPercentage: number | null;
  limitToQuantity: boolean | null;
  bundleConfig: BundleConfig;
  pageConfig: PageConfig;
  giftConfig: GiftConfig;
  enableDiscount: boolean;
  priority: number;
}

export interface DiscountSetData {
  id: string | null;
  discountData: DiscountData[];
}

export interface DiscountRule {
  discountTitle: string;
  products: DiscountProduct[];
  discountPercentage: number;
  limitToQuantity: boolean;
  bundleConfig: BundleConfig & Record<string, unknown>;
  pageConfig: PageConfig & Record<string, unknown>;
  giftConfig: GiftConfig & Record<string, unknown>;
  priority: number;
  enableDiscount: boolean;
}

export interface ActionSetup {
  transformerSetup: string;
  discountSetup: string;
}

export interface ActionPayload {
  ruleToSave: DiscountRule;
  setup: ActionSetup;
}

export interface CartTransformDiscount {
  discountTitle: string;
  products: DiscountProduct[];
  discountPercentage: number;
  limitToQuantity: boolean;
  bundleConfig: BundleConfig & Record<string, unknown>;
  pageConfig: { enablePageDiscount: boolean; pageAttribute: string };
  giftConfig: { enableGiftProduct: boolean; giftDiscount: number; giftProduct: DiscountProduct[] };
  enableDiscount: boolean;
  priority: number;
  order?: number;
}
