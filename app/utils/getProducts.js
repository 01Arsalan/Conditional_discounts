import { getCreds } from "./getCreds";

export async function fetchProducts(shop, accessToken, request) {
  try {
    // 🔑 If shop or token not passed, get from request
    if (!shop || !accessToken) {
      const creds = await getCreds(request);
      shop = creds.shop;
      accessToken = creds.accessToken;
    }

    const response = await fetch(`https://${shop}/admin/api/2024-07/products.json`, {
      method: "GET",
      headers: {
        "X-Shopify-Access-Token": accessToken,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch products: ${response.statusText}`);
    }

    const data = await response.json();
    const products = data.products || [];

    // 🔄 Normalize products for UI
    return products.map((p) => {
      if (p.variants.length === 1) {
        const v = p.variants[0];
        return {
          id: v.id,
          title: p.title,
          image: p.image?.src,
          price: v.price,
          variants: [],
        };
      }

      return {
        id: p.id,
        title: p.title,
        image: p.image?.src,
        variants: p.variants.map((v) => ({
          id: v.id,
          title: v.title,
          price: v.price,
          image: v.image?.src || p.image?.src,
        })),
      };
    });
  } catch (error) {
    console.error("Error in fetchProducts:", error);
    throw error;
  }
}

