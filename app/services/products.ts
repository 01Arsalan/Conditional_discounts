import type { NormalizedProduct } from "../types/discount";

export async function fetchProducts(
  shop: string,
  accessToken: string
): Promise<NormalizedProduct[]> {
  const response = await fetch(
    `https://${shop}/admin/api/2024-07/products.json`,
    {
      headers: {
        "X-Shopify-Access-Token": accessToken,
        "Content-Type": "application/json",
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Failed to fetch products: ${response.statusText}`);
  }

  const data = await response.json();
  return normalizeProductResponse(data.products || []);
}

export async function fetchProductsByAdmin(
  shop: string,
  accessToken: string
): Promise<NormalizedProduct[]> {
  const response = await fetch(
    `https://${shop}/admin/api/2024-04/products.json?limit=50`,
    {
      headers: {
        "X-Shopify-Access-Token": accessToken,
        "Content-Type": "application/json",
      },
    }
  );

  if (!response.ok) return [];

  const data = await response.json();
  return normalizeProductResponse(data.products || []);
}

function normalizeProductResponse(
  products: Record<string, unknown>[]
): NormalizedProduct[] {
  return products.map((p: Record<string, unknown>) => {
    const variants = p.variants as Record<string, unknown>[];
    if (variants.length === 1) {
      const v = variants[0];
      return {
        id: v.id as string | number,
        title: p.title as string,
        image: (p.image as Record<string, unknown>)?.src as string | undefined,
        price: v.price as string,
        variants: [],
      };
    }

    return {
      id: p.id as string | number,
      title: p.title as string,
      image: (p.image as Record<string, unknown>)?.src as string | undefined,
      variants: variants.map((v: Record<string, unknown>) => ({
        id: v.id as string | number,
        title: v.title as string,
        price: v.price as string,
        image: (v.image as Record<string, unknown>)?.src ||
          (p.image as Record<string, unknown>)?.src as string | undefined,
      })),
    };
  });
}
