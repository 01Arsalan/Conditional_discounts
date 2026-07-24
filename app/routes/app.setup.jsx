import { Page } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import DiscountSelectors from "../components/DiscountSelectors";
import DiscountSetup from "../components/DiscountSetup";
import { useState } from "react";
import { data, useLoaderData } from "@remix-run/react";
import { authenticate } from "../shopify.server";
import { fetchProducts } from "../services/products";
import { loadDiscountSet, saveDiscountRule, getDiscountRules } from "../services/discounts";
import { createEmptyDiscountData } from "../helpers/discount";
import {
  getCartTransformId,
  createOrUpdateBundleProduct,
  deleteBundleProduct,
  createCartTransform,
} from "../services/shopify";
import { saveCartTransformMetafield, saveShopMetafield } from "../services/metafields";
import {
  DISCOUNT_SLOT_COUNT,
  CART_TRANSFORM_FUNCTION_ID,
  SHOP_METAFIELD_NAMESPACE,
  SHOP_METAFIELD_KEY,
} from "../constants/discounts";

import appStylesHref from "../styles.css?url";

export const links = () => [{ rel: "stylesheet", href: appStylesHref }];

export async function loader({ request }) {
  try {
    const { session } = await authenticate.admin(request);
    const shop = session.shop;
    const accessToken = session.accessToken;
    const discountSet = await loadDiscountSet(shop);
    const products = await fetchProducts(shop, accessToken);
    return { products, discountSet };
  } catch {
    return {
      products: [],
      discountSet: {
        id: null,
        discountData: Array.from({ length: DISCOUNT_SLOT_COUNT }, () =>
          createEmptyDiscountData()
        ),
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
        const { session: session2, admin } = await authenticate.admin(request);
        const shop = session2.shop;

        if (discountSetup) {
          if (bundleConfig?.enableBundling) {
            const bundleProductIndex = discountIndex;
            if (!bundleConfig?.title) {
              return new Response(
                JSON.stringify({
                  status: "error",
                  message: "Bundle title is required when bundling is enabled.",
                }),
                { status: 400 }
              );
            }

            const bundleData = await createOrUpdateBundleProduct(
              admin,
              bundleConfig.title,
              bundleProductIndex
            );

            if (bundleData?.productId) {
              discountRule.bundleConfig.id = bundleData.productId;
              discountRule.bundleConfig.variantId = bundleData.variantId;
              bundleConfig.id = bundleData.productId;
              bundleConfig.variantId = bundleData.variantId;
            }
          } else {
            if (bundleConfig?.id) {
              await deleteBundleProduct(admin, bundleConfig.id);
              discountRule.bundleConfig = {
                enableBundling: false,
                title: "",
                id: null,
              };
            }
          }

          await saveDiscountRule(shop, discountIndex, discountRule);

          const cartTransformId = await getCartTransformId(admin);
          if (cartTransformId) {
            const rules = await getDiscountRules(shop);
            await saveCartTransformMetafield(admin, cartTransformId, rules);
            await saveShopMetafield(admin, SHOP_METAFIELD_NAMESPACE, SHOP_METAFIELD_KEY, rules);
          }

          return data({ success: true });
        } else if (transformerSetup) {
          await createCartTransform(admin, CART_TRANSFORM_FUNCTION_ID);
          return data({ success: true });
        }

        return new Response(
          JSON.stringify({ status: "error", message: "Invalid setup type" }),
          { status: 400 }
        );
      } catch (error) {
        return new Response(
          JSON.stringify({
            status: "error",
            message: error instanceof Error ? error.message : "Unknown error",
          }),
          { status: 500 }
        );
      }
    }

    case "DELETE": {
      return new Response(
        JSON.stringify({ status: "delete not implemented yet" })
      );
    }

    default:
      return new Response(
        JSON.stringify({ error: "Method Not Allowed" }),
        { status: 405 }
      );
  }
}

export default function Setup() {
  const [selectedDiscount, setSelectedDiscount] = useState(0);
  const loaderData = useLoaderData();
  const [products] = useState(loaderData.products || []);
  const [discountSet, setDiscountSet] = useState(loaderData.discountSet || []);

  return (
    <Page fullWidth classNames="page-container">
      <div className="content-container">
        <TitleBar title="Setup Page Discounts" />
        <DiscountSelectors
          selectorCount={DISCOUNT_SLOT_COUNT}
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
