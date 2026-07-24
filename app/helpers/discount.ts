import type {
  DiscountData,
  DiscountProduct,
  NormalizedProduct,
} from "../types/discount";
import { DISCOUNT_PERCENTAGE_MAX, PRIORITY_MAX, PRIORITY_MIN } from "../constants/discounts";

export function normalizeProduct(
  p: NormalizedProduct
): NormalizedProduct {
  if (p.variants.length === 1) {
    const v = p.variants[0];
    return {
      id: v.id,
      title: p.title,
      image: p.image,
      price: v.price,
      variants: [],
    };
  }
  return {
    id: p.id,
    title: p.title,
    image: p.image,
    variants: p.variants.map((v) => ({
      id: v.id,
      title: v.title,
      price: v.price,
      image: v.image || p.image,
    })),
  };
}

export function normalizeProducts(
  products: NormalizedProduct[]
): NormalizedProduct[] {
  return products.map(normalizeProduct);
}

export function clampDiscount(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits === "") return "";
  return Math.min(parseInt(digits, 10), DISCOUNT_PERCENTAGE_MAX).toString();
}

export function clampPriority(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits === "") return "";
  return Math.min(
    Math.max(parseInt(digits, 10), PRIORITY_MIN),
    PRIORITY_MAX
  ).toString();
}

export function findSelectedProducts(
  products: NormalizedProduct[],
  selectedProducts: DiscountProduct[] | undefined
): DiscountProduct[] {
  return products
    .flatMap((p) => {
      if (p.variants.length === 0) {
        const match = selectedProducts?.find((cp) => cp.id === p.id);
        return match ? [{ ...p, quantity: match.quantity || 1 }] : [];
      }
      return p.variants.map((v) => {
        const match = selectedProducts?.find((cp) => cp.id === v.id);
        return match
          ? { ...v, productTitle: p.title, quantity: match.quantity || 1 }
          : null;
      });
    })
    .filter(Boolean) as DiscountProduct[];
}

export function updateDiscountField<T extends DiscountData>(
  discount: T,
  field: string,
  value: unknown
): T {
  return { ...discount, [field]: value };
}

export function updateNestedDiscountField<T extends DiscountData>(
  discount: T,
  path: string[],
  value: unknown
): T {
  if (path.length === 0) return discount;
  if (path.length === 1) return { ...discount, [path[0]]: value };

  const [first, ...rest] = path;
  const nested = (discount as Record<string, unknown>)[first];
  return {
    ...discount,
    [first]: updateNestedDiscountField(
      nested as T,
      rest,
      value
    ),
  } as T;
}

export function createEmptyDiscountData(): DiscountData {
  return {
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
}
