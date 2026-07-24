import { useFetcher, useLoaderData } from "@remix-run/react";
import { useState, useEffect } from "react";
import { Page, Layout, Card, BlockStack, Button, TextField } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import SliderToggle from "../components/toggler";
import ProductSelector from "../components/ProductSelector";
import { fetchProductsByAdmin } from "../services/products";
import { createOrUpdateBundleProduct, deleteBundleProduct, getCartTransformId } from "../services/shopify";
import { saveCartTransformMetafield, saveShopMetafield } from "../services/metafields";
import {
  CART_TRANSFORM_FUNCTION_ID,
  DISCOUNT_PERCENTAGE_MAX,
} from "../constants/discounts";

export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const accessToken = session.accessToken;

  try {
    let conditionalDiscount = await prisma.conditionalDiscount.findUnique({
      where: { id: shop },
    });

    if (!conditionalDiscount) {
      conditionalDiscount = {
        id: shop,
        products: [],
        discountPercentage: null,
        limitToQuantity: null,
        enableBundling: false,
        bundleData: {},
        enablePageBasedDiscount: false,
        sourcePage: "",
        giftData: {
          enableGiftProduct: false,
          giftDiscount: 0,
          giftProduct: null,
        },
      };
    }

    const products = await fetchProductsByAdmin(shop, accessToken);
    return { products, conditionalDiscount };
  } catch {
    return {
      products: [],
      conditionalDiscount: {
        id: shop,
        products: [],
        discountPercentage: null,
        limitToQuantity: null,
        enableBundling: false,
        bundleId: null,
      },
    };
  }
}

export async function action({ request }) {
  switch (request.method) {
    case "POST": {
      const formData = await request.formData();
      const selectedProducts = JSON.parse(
        formData.get("selectedProducts") || "[]"
      );
      const discountPercentage = JSON.parse(
        formData.get("discountPercentage") || 0
      );
      const limitToQuantity = formData.get("limitToQuantity");
      const enableBundling = formData.get("enableBundling");
      const discountSetup = formData.get("discountSetup");
      const bundleTitle = formData.get("bundleTitle");
      const bundleId = formData.get("bundleId");
      const enablePageBasedDiscount = formData.get("enablePageBasedDiscount");
      const sourcePage = formData.get("sourcePage");
      const giftData = JSON.parse(formData.get("giftData") || "{}");
      const transformerSetup = formData.get("transformerSetup");
      const { session, admin } = await authenticate.admin(request);
      const shop = session?.shop;
      let bundleData = {};

      try {
        if (enableBundling === "true") {
          if (!bundleTitle) {
            return new Response(
              JSON.stringify({
                status: "error",
                message:
                  "Bundle title is required when bundling is enabled.",
              }),
              { status: 400 }
            );
          }
          const result = await createOrUpdateBundleProduct(
            admin,
            bundleTitle,
            0
          );
          if (result) {
            bundleData = result;
          }
        } else {
          await deleteBundleProduct(admin, bundleId);
        }

        if (discountSetup) {
          const products = selectedProducts.map((p) => ({
            id: p.id,
            quantity: p.quantity,
          }));

          await prisma.conditionalDiscount.upsert({
            where: { id: shop },
            update: {
              discountPercentage,
              products,
              limitToQuantity: limitToQuantity === "true",
              enableBundling: enableBundling === "true",
              bundleData,
              enablePageBasedDiscount: enablePageBasedDiscount === "true",
              sourcePage,
              giftData: {
                enableGiftProduct: giftData.enableGiftProduct,
                giftProduct: giftData.giftProduct,
                giftDiscount: giftData.giftDiscount,
              },
            },
            create: {
              id: shop,
              discountPercentage,
              products,
              limitToQuantity: limitToQuantity === "true",
              enableBundling: enableBundling === "true",
              bundleData,
              enablePageBasedDiscount: enablePageBasedDiscount === "true",
              sourcePage,
              giftData: {
                enableGiftProduct: giftData.enableGiftProduct,
                giftProduct: giftData.giftProduct,
                giftDiscount: giftData.giftDiscount,
              },
            },
          });

          const cartTransformId = await getCartTransformId(admin);
          if (cartTransformId) {
            const updatedDiscountData =
              await prisma.conditionalDiscount.findUnique({
                where: { id: shop },
              });
            await saveCartTransformMetafield(
              admin,
              cartTransformId,
              updatedDiscountData
            );
            await saveShopMetafield(
              admin,
              "conditional_discount",
              "discount_conditions",
              {
                products,
                giftData,
                pageBasedDiscount: {
                  enablePageBasedDiscount,
                  sourcePage,
                },
                bundleData,
              }
            );
          }

          return new Response(JSON.stringify({ status: "ok" }), {
            headers: { "Content-Type": "application/json" },
          });
        } else if (transformerSetup) {
          const response = await admin.graphql(
            `
              mutation CartTransformCreate(
                $functionId: String!
                $blockOnFailure: Boolean!
              ) {
                cartTransformCreate(
                  functionId: $functionId
                  blockOnFailure: $blockOnFailure
                ) {
                  userErrors {
                    field
                    message
                  }
                  cartTransform {
                    id
                  }
                }
              }
            `,
            {
              variables: {
                functionId: CART_TRANSFORM_FUNCTION_ID,
                blockOnFailure: true,
              },
            }
          );

          return new Response(JSON.stringify(await response.json()), {
            headers: { "Content-Type": "application/json" },
          });
        }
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

function normalizeSelectedProducts(
  products,
  conditionalDiscount,
  isGift = false
) {
  const source = isGift
    ? conditionalDiscount?.giftData?.giftProduct
    : conditionalDiscount?.products;

  if (!source) return [];

  return products
    .flatMap((p) => {
      if (p.variants.length === 0) {
        const match = Array.isArray(source)
          ? source.find((cp) => cp.id === p.id)
          : source.id === p.id
            ? source
            : null;
        return match
          ? [{ ...p, quantity: match.quantity || 1, productTitle: p.title }]
          : [];
      }
      return p.variants.map((v) => {
        const match = Array.isArray(source)
          ? source.find((cp) => cp.id === v.id)
          : source.id === v.id
            ? source
            : null;
        return match
          ? { ...v, productTitle: p.title, quantity: match.quantity || 1 }
          : null;
      });
    })
    .filter(Boolean);
}

export default function ProductPickerPage() {
  const { products, conditionalDiscount } = useLoaderData();
  const fetcher = useFetcher();

  const [isConditionalProductsModal, setIsConditionalProductsModal] = useState(
    false
  );
  const [isGiftProductModal, setIsGiftProductModal] = useState(false);

  const [selectedProducts, setSelectedProducts] = useState(() =>
    normalizeSelectedProducts(products, conditionalDiscount)
  );

  const [giftProduct, setGiftProduct] = useState(() =>
    normalizeSelectedProducts(products, conditionalDiscount, true)
  );

  const [discountPercentage, setDiscountPercentage] = useState(
    conditionalDiscount?.discountPercentage || 0
  );

  const [limitToQuantity, setLimitToQuantity] = useState(
    conditionalDiscount.limitToQuantity || false
  );
  const [enableBundling, setEnableBundling] = useState(
    conditionalDiscount.enableBundling || false
  );
  const [enablePageBasedDiscount, setEnablePageBasedDiscount] = useState(
    conditionalDiscount.enablePageBasedDiscount || false
  );
  const [giftData, setGiftData] = useState(
    conditionalDiscount.giftData || {
      enableGiftProduct: false,
      giftDiscount: 0,
      giftProduct: "",
    }
  );
  const [bundleData, setBundleData] = useState(
    conditionalDiscount.bundleData || {}
  );
  const [sourcePage, setSourcePage] = useState(
    conditionalDiscount.sourcePage || ""
  );

  useEffect(() => {
    setBundleData(conditionalDiscount.bundleData);
  }, [conditionalDiscount.bundleData]);

  useEffect(
    () =>
      setGiftData((prev) => ({ ...prev, giftProduct: giftProduct })),
    [giftProduct]
  );

  const handleSave = () => {
    fetcher.submit(
      {
        selectedProducts: JSON.stringify(selectedProducts),
        discountPercentage,
        discountSetup: "true",
        limitToQuantity,
        enableBundling,
        bundleTitle: bundleData.title,
        bundleId: conditionalDiscount.bundleData.id,
        sourcePage: enablePageBasedDiscount ? sourcePage : "",
        enablePageBasedDiscount,
        giftData: JSON.stringify(giftData),
      },
      { method: "post" }
    );
  };

  const handlePercentageChange = (value) => {
    const digits = value.replace(/\D/g, "");
    if (digits === "") {
      setDiscountPercentage("");
      return;
    }
    setDiscountPercentage(
      Math.min(parseInt(digits, 10), DISCOUNT_PERCENTAGE_MAX).toString()
    );
  };

  return (
    <Page fullWidth>
      <TitleBar title="Product Picker Example" />

      <Layout>
        <Layout.Section>
          <Card sectioned>
            <BlockStack gap="500">
              <ProductSelector
                active={isConditionalProductsModal}
                setActive={setIsConditionalProductsModal}
                products={products}
                selectedProducts={selectedProducts}
                setSelectedProducts={setSelectedProducts}
                ButtonText="Select Products"
                limitToSelection={5}
              />

              {selectedProducts.length > 0 && (
                <>
                  <div style={{ marginTop: "1rem" }}>
                    <TextField
                      label="Enter Discount Percentage (%)"
                      type="number"
                      value={discountPercentage}
                      onChange={handlePercentageChange}
                      autoComplete="off"
                      inputMode="numeric"
                    />
                  </div>

                  <SliderToggle
                    label="Limit discount to required quantity only"
                    value={limitToQuantity}
                    onChange={setLimitToQuantity}
                  />

                  <SliderToggle
                    label="Enable bundling for discounted products"
                    value={enableBundling}
                    onChange={setEnableBundling}
                  />

                  {enableBundling && (
                    <TextField
                      label="Enter bundle title"
                      type="text"
                      value={bundleData.title}
                      onChange={(value) => {
                        setBundleData((prev) => ({
                          ...prev,
                          title: value,
                        }));
                      }}
                    />
                  )}

                  <SliderToggle
                    label="Enable Page Based Discount"
                    value={enablePageBasedDiscount}
                    onChange={setEnablePageBasedDiscount}
                  />

                  {enablePageBasedDiscount && (
                    <TextField
                      label="Enter Source Page attribute value"
                      type="text"
                      value={sourcePage}
                      onChange={(value) => {
                        setSourcePage((value || "").trim());
                      }}
                    />
                  )}

                  <SliderToggle
                    label="Enable Gift Product"
                    value={giftData.enableGiftProduct}
                    onChange={(value) => {
                      setGiftData((prev) => ({
                        ...prev,
                        enableGiftProduct: value,
                      }));
                    }}
                  />

                  {giftData.enableGiftProduct && (
                    <ProductSelector
                      active={isGiftProductModal}
                      setActive={setIsGiftProductModal}
                      products={products}
                      selectedProducts={giftProduct}
                      setSelectedProducts={setGiftProduct}
                      ButtonText="Select Gift Product"
                      limitToSelection={1}
                    />
                  )}

                  {giftData.enableGiftProduct && (
                    <TextField
                      label="Enter Discount for Gift Product"
                      type="number"
                      value={giftData.giftDiscount}
                      onChange={(value) => {
                        const digits = value.replace(/\D/g, "");
                        if (digits === "") {
                          setGiftData((prev) => ({
                            ...prev,
                            giftDiscount: "",
                          }));
                          return;
                        }
                        setGiftData((prev) => ({
                          ...prev,
                          giftDiscount: Math.min(
                            parseInt(digits, 10),
                            DISCOUNT_PERCENTAGE_MAX
                          ).toString(),
                        }));
                      }}
                      autoComplete="off"
                      inputMode="numeric"
                    />
                  )}

                  <div style={{ marginTop: "1rem" }}>
                    <Button primary onClick={handleSave}>
                      Save Selection
                    </Button>
                  </div>
                </>
              )}
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
