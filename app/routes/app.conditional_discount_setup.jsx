// Setup your app’s test publication for the current development store so it can publish bundle wrapper-products properly in production mode.

// ON: 
// UI



import { useFetcher, useLocation, useLoaderData } from "@remix-run/react";
import { useState, useEffect } from "react";
import {
  Page,
  Layout,
  Card,
  BlockStack,
  Button,
  TextField,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import prisma from "../db.server.js";
import SliderToggle from "../components/toggler.jsx";
import ProductSelector from "../components/ProductSelector.jsx";
import { createProduct, deleteProduct } from "../utils/CreateDeleteProduct.js";
import { saveShopMetafield } from "../utils/updateStoreGiftMetafield.js";



export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const accessToken = session.accessToken;

  try {
    let conditionalDiscount = await prisma.conditionalDiscount.findUnique({
      where: { id: shop },
    });

    // ✅ If no data found → return object with default empty values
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

    const response = await fetch(
      `https://${shop}/admin/api/2024-04/products.json?limit=50`,
      {
        headers: {
          "X-Shopify-Access-Token": accessToken,
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) return { products: [], conditionalDiscount };

    const data = await response.json();

    const products = data.products.map((p) => {
      if (p.variants.length === 1) {
        // ✅ Single variant → treat product as variant
        const v = p.variants[0];
        return {
          id: v.id,
          title: p.title,
          image: p.image?.src,
          price: v.price,
          variants: [],
        };
      }

      // ✅ Multi-variant → keep variants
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

    return { products, conditionalDiscount };
  } catch (err) {
    console.error("Loader error:", err);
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
      const selectedProducts = JSON.parse(formData.get("selectedProducts") || "[]");
      const discountPercentage = JSON.parse(formData.get("discountPercentage") || 0);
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
          if (!bundleTitle) return new Response(JSON.stringify({ status: "error", message: "Bundle title is required when bundling is enabled." }), { status: 400 });
          // Create a new product for the bundle
          bundleData = await createProduct(admin, bundleTitle)

          console.log("Bundle product created:", bundleData);
        } else {
          await deleteProduct(admin, bundleId);
        }

        if (discountSetup) {
          console.log("Discount setup initiated.", selectedProducts);

          const updatedDiscountData = await prisma.conditionalDiscount.upsert({
            where: { id: shop },
            update: {
              id: shop,
              discountPercentage,
              products: selectedProducts.map(p => ({
                id: p.id,
                quantity: p.quantity
              })),
              limitToQuantity: limitToQuantity === "true",
              enableBundling: enableBundling === "true",
              bundleData,
              enablePageBasedDiscount: enablePageBasedDiscount === "true",
              sourcePage,
              giftData: {enableGiftProduct: giftData.enableGiftProduct, giftProduct: giftData.giftProduct, giftDiscount: giftData.giftDiscount}
            },
            create: {
              id: shop,
              discountPercentage,
              products: selectedProducts.map(p => ({
                id: p.id,
                quantity: p.quantity
              })),
              limitToQuantity: limitToQuantity === "true",
              enableBundling: enableBundling === "true",
              bundleData,
              enablePageBasedDiscount: enablePageBasedDiscount === "true",
              sourcePage,
              giftData: {enableGiftProduct: giftData.enableGiftProduct, giftProduct: giftData.giftProduct, giftDiscount: giftData.giftDiscount}
            },
          });


          console.log("Updated conditional discount:", updatedDiscountData);

          // Dynamically fetch CartTransform ID
          const cartTransformId = await getCartTransformId(admin);

          if (cartTransformId) {
            await saveCartTransformMetafield(admin, cartTransformId, updatedDiscountData);
            console.log("Updated CartTransform metafield.");
            await saveShopMetafield(admin, "conditional_discount", "discount_conditions", {products: updatedDiscountData.products, giftData, pageBasedDiscount: {enablePageBasedDiscount, sourcePage}, bundleData});

          } else {
            console.error("CartTransform ID not found.");
          }

          return new Response(JSON.stringify({ status: "ok" }), {
            headers: { "Content-Type": "application/json" }
          });
        }

        else if (transformerSetup) {
          console.log("Transformer setup initiated.");
          const response = await admin.graphql(`
            mutation CartTransformCreate($functionId: String!, $blockOnFailure: Boolean!) {
              cartTransformCreate(functionId: $functionId, blockOnFailure: $blockOnFailure) {
                userErrors {
                  field
                  message
                }
                cartTransform {
                  id
                }
              }
            }
          `, {
            variables: {
              functionId: "11b55f24-4f61-4dd6-a295-56410a93649e",
              blockOnFailure: true
            }
          });

          console.log("Transformer setup response:", await response.json());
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

// --- Utility Functions ---

async function getCartTransformId(admin) {
  const query = `
    query {
      cartTransforms(first: 1) {
        edges {
          node {
            id
            functionId
          }
        }
      }
    }
  `;

  const res = await admin.graphql(query);
  const json = await res.json();
  return json.data?.cartTransforms?.edges[0]?.node?.id || null;
}

async function saveCartTransformMetafield(admin, cartTransformId, updatedDiscountData) {

  const { products, limitToQuantity, discountPercentage, enableBundling, bundleData, enablePageBasedDiscount, sourcePage, giftData } = updatedDiscountData;

  const mutation = `
    mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        metafields {
          id
          namespace
          key
          value
          type
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const variables = {
    metafields: [
      {
        ownerId: cartTransformId,
        namespace: "cart_transform",
        key: "discount_conditions",
        value: JSON.stringify({ products, limitToQuantity, discountPercentage, enableBundling, bundleData, enablePageBasedDiscount, sourcePage, giftData }),
        type: "json"
      }
    ]
  };

  const res = await admin.graphql(mutation, { variables });
  const json = await res.json();

  if (json.data?.metafieldsSet?.userErrors?.length) {
    throw new Error("Metafield save error: " + json.data.metafieldsSet.userErrors[0].message);
  }
}

export default function ProductPickerPage() {
  const { products, conditionalDiscount } = useLoaderData();
  const fetcher = useFetcher();
  const location = useLocation();

  useEffect(() => {
    setBundleData(conditionalDiscount.bundleData);
  }, [conditionalDiscount.bundleData]);

  const [isConditionalProductsModal, setIsConditionalProductsModal] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState(
    products
      .flatMap((p) =>
        p.variants.length === 0
          ? (() => {
            const match = conditionalDiscount?.products?.find((cp) => cp.id === p.id);
            return match ? [{ ...p, quantity: match.quantity || 1 }] : [];
          })()
          : p.variants.map((v) => {
            const match = conditionalDiscount?.products?.find((cp) => cp.id === v.id);
            return match
              ? { ...v, productTitle: p.title, quantity: match.quantity || 1 }
              : null;
          })
      )
      .filter(Boolean)
  );

  const [isGiftProductModal, setIsGiftProductModal] = useState(false);
  const [giftProduct, setGiftProduct] = useState(
    products
      .flatMap((p) =>
        p.variants.length === 0
          ? (() => {
            const match = conditionalDiscount?.giftData?.giftProduct?.id === p.id;
            return match ? [{ ...p, quantity: match.quantity || 1 }] : [];
          })()
          : p.variants.map((v) => {
            const match = conditionalDiscount?.giftData?.giftProduct[0]?.id === v.id;
            return match
              ? { ...v, productTitle: p.title, quantity: match.quantity || 1 }
              : null;
          })
      )
      .filter(Boolean)
  );

  console.log("Gift product:", giftProduct);

  const [discountPercentage, setDiscountPercentage] = useState(
    conditionalDiscount?.discountPercentage || 0
  );

  const [limitToQuantity, setLimitToQuantity] = useState(conditionalDiscount.limitToQuantity || false);
  const [enableBundling, setEnableBundling] = useState(conditionalDiscount.enableBundling || false);
  const [enablePageBasedDiscount, setEnablePageBasedDiscount] = useState(conditionalDiscount.enablePageBasedDiscount || false);
  const [giftData, setGiftData] = useState(conditionalDiscount.giftData || { enableGiftProduct: false, giftDiscount: 0, giftProduct: giftProduct || "" });
  const [bundleData, setBundleData] = useState(conditionalDiscount.bundleData || {});
  const [sourcePage, setSourcePage] = useState(conditionalDiscount.sourcePage || "");

  useEffect(() => setIsConditionalProductsModal(false), [location.pathname]);
  useEffect(() => setGiftData((prev)=>({ ...prev, giftProduct: giftProduct  })), [giftProduct]);


  const handleSave = () => {
    fetcher.submit(
      {
        selectedProducts: JSON.stringify(selectedProducts),
        discountPercentage,
        discountSetup: "true",
        limitToQuantity: limitToQuantity,
        enableBundling,
        bundleTitle: bundleData.title,
        bundleId: conditionalDiscount.bundleData.id,
        sourcePage: enablePageBasedDiscount ? sourcePage : "",
        enablePageBasedDiscount,
        giftData: JSON.stringify(giftData)
      },
      { method: "post" }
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
                      onChange={(value) => {
                        // Remove non-digits
                        let intValue = value.replace(/\D/g, "");

                        // Limit to 100
                        if (intValue !== "") {
                          intValue = Math.min(parseInt(intValue, 10), 100).toString();
                        }

                        setDiscountPercentage(intValue);
                      }}
                      autoComplete="off"
                      inputMode="numeric" // helps show numeric keyboard on mobile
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
                        setBundleData((prev) => ({ ...prev, title: value }));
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
                        setSourcePage((prev) => (value || "").trim());
                      }}
                    />
                  )}




                  <SliderToggle
                    label="Enable Gift Product"
                    value={giftData.enableGiftProduct}
                    onChange={(value) => {
                      setGiftData((prev) => ({ ...prev, enableGiftProduct: value }));
                    }}
                  />


                  {giftData.enableGiftProduct && (
                    // add a product selector for gift product-- limi to 1 : giftData.giftId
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
                        // Remove non-digits
                        let intValue = value.replace(/\D/g, "");
                        // Limit to 100
                        if (intValue !== "") {
                          intValue = Math.min(parseInt(intValue, 10), 100).toString();
                        }
                        setGiftData((prev) => ({ ...prev, giftDiscount: intValue }));
                      }}
                      autoComplete="off"
                      inputMode="numeric"
                    />
                  )}

                  <div style={{ marginTop: "1rem" }}>
                    <Button primary onClick={handleSave}>Save Selection</Button>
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
