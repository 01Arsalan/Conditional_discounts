import { Page } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import DiscountSelectors from "../components/DiscountSelectors";
import DiscountSetup from "../components/DiscountSetup";
import { useState } from "react";
import { data, useLoaderData } from "@remix-run/react";
import { getCreds } from "../utils/getCreds";
import { fetchProducts } from "../utils/getProducts";
import { loadDiscountSet } from "../utils/getDiscountSet";
import { saveDiscountRule, getDiscountRules } from "../utils/dbHelpers.js";
import { emptyDiscount } from "../utils/boilerplate.js";

import { CreateCartTransform, getCartTransformId, saveCartTransformMetafield, saveShopMetafield, createProduct, deleteProduct } from "../utils/serverHelper.js";

import appStylesHref from "../styles.css?url"; // Import your styles

export const links = () => [
  { rel: "stylesheet", href: appStylesHref },
];


export async function loader({ request }) {
  try {
    const { shop, accessToken } = await getCreds(request);

    // 1. Load discount set from DB
    const discountSet = await loadDiscountSet(shop);

    // 2. Fetch products from Shopify API
    const products = await fetchProducts(shop, accessToken);

    return { products, discountSet };
  } catch (err) {
    console.error("Loader error:", err);

    return {
      products: [],
      discountSet: {
        id: null,
        discountData: Array.from({ length: 5 }).map(() => ({ ...emptyDiscount })),
      },
    };
  }
}

export async function action({ request }) {

  const formData = await request.formData();
  const discountData = JSON.parse(formData.get("discountRule") || null);
  const discountIndex = JSON.parse(formData.get("discountIndex") || 0);
  const setup = discountData.setup;

  const discountRule = discountData.ruleToSave || null;
  const bundleConfig = discountRule.bundleConfig || null;
  const discountSetup = setup.discountSetup == "true";
  const transformerSetup = setup.transformerSetup == "true";


  switch (request.method) {
    case "POST": {
      try {
        // ✅ authenticate and get shop
        const { shop, accessToken, admin } = await getCreds(request);

        if (discountSetup) {

          if (bundleConfig?.enableBundling ) {
            const bundleProductIndex = discountIndex;

            if (!bundleConfig?.title) return new Response(JSON.stringify({ status: "error", message: "Bundle title is required when bundling is enabled." }), { status: 400 });
            // Create a new product for the bundle
            const bundleData = await createProduct(admin, bundleConfig?.title, bundleProductIndex)

            console.log("Bundle product creation response:", bundleData);

            if(bundleData?.productId){
              discountRule.bundleConfig.id = bundleData.productId;
              discountRule.bundleConfig.variantId = bundleData.variantId;
              bundleConfig.id = bundleData.productId;
              bundleConfig.variantId = bundleData.variantId;
            }

            console.log("Bundle product created:", bundleData);
          } else {

            if (bundleConfig?.id) {
              console.log("Deleting bundle product with ID:", bundleConfig.id);
              const deletedProduct = await deleteProduct(admin, bundleConfig?.id);
              console.log("Deleted bundle product:", deletedProduct);
              discountRule.bundleConfig = { enableBundling: false, title: "", id: null }
            }
          }

          // ✅ call helper to update or create
          const updatedDiscount = await saveDiscountRule(
            shop,
            discountIndex,
            discountRule
          );

          const cartTransformId = await getCartTransformId(admin)

          if (cartTransformId) {

            const rules = await getDiscountRules(shop)

            console.log("Saving Cart Transform with rules:", rules);

            await saveCartTransformMetafield(admin, cartTransformId, rules);
            await saveShopMetafield(admin, "conditional_discounts", "rules", rules);
          } else {
            console.error("CartTransform ID not found.");
          }
          return data({ success: true, discount: updatedDiscount });

        }
        else if (transformerSetup) {
          CreateCartTransform(admin)
        }

      } catch (error) {
        console.error("DB Save Error:", error);
        return new Response(JSON.stringify({ status: "error", message: error.message }), { status: 500 });
      }
    }

    case "DELETE": {
      return new Response(JSON.stringify({ status: "delete not implemented yet" }));
    }

    default:
      return new Response(JSON.stringify({ error: "Method Not Allowed" }), { status: 405 });
  }
}

export default function Setup() {

  const [selectedDiscount, setSelectedDiscount] = useState(0);

  const data = useLoaderData();

  const [products, setProducts] = useState(data.products || []);
  const [discountSet, setDiscountSet] = useState(data.discountSet || [])

  console.log("Loader data:", data);


  return (
    <Page fullWidth classNames="page-container">
      <div className="content-container">
        <TitleBar title="Setup Page Discounts" />
        <DiscountSelectors
          selectorCount={5}
          selectedDiscount={selectedDiscount}
          setSelectedDiscount={setSelectedDiscount}
          isPlus={true}
        />
        <DiscountSetup
          products={products}
          discountSet={discountSet}
          setDiscountSet={setDiscountSet}
          selectedDiscount={selectedDiscount}
        />
      </div>
    </Page>
  );
}