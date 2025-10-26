
// /**
//  * @typedef {import("../generated/api").CartTransformRunInput} CartTransformRunInput
//  * @typedef {import("../generated/api").CartTransformRunResult} CartTransformRunResult
//  */

// /**
//  * @param {CartTransformRunInput} input
//  * @returns {CartTransformRunResult}
//  */

// export function cartTransformRun(input) {
//   const discountConditions = parseDiscountConditions(input);
//   if (!discountConditions) return { operations: [] };

//   const { products, enableBundling, discountPercentage, limitToQuantity, bundleData, enablePageBasedDiscount, sourcePage } = discountConditions;
//   const cartLines = input.cart.lines;

//   if (!conditionsMet(products, cartLines, enablePageBasedDiscount, sourcePage )) return { operations: [] };

//   const operations = enableBundling
//     ? buildBundlingOperations(products, cartLines, discountPercentage, bundleData, enablePageBasedDiscount, sourcePage)
//     : buildNonBundlingOperations(products, cartLines, discountPercentage, limitToQuantity, enablePageBasedDiscount, sourcePage);

//   return { operations };
// }

// // --------------------
// // Parsing & Validation
// // --------------------
// function parseDiscountConditions(input) {
//   const metafieldValue = input.cartTransform?.metafield?.value;
//   if (!metafieldValue) return null;

//   try {
//     return JSON.parse(metafieldValue);
//   } catch {
//     return null;
//   }
// }

// // --------------------
// // Condition Checking
// // --------------------
// function conditionsMet(requiredProducts, cartLines, enablePageBasedDiscount, sourcePage) {

//   if (enablePageBasedDiscount) {
//     return requiredProducts.every(condition => {
//       const foundLine = cartLines.find(line => {
//         const variantId = getVariantId(line.merchandise.id);
//         return variantId === condition.id.toString() 
//           && line.quantity >= condition.quantity 
//           && (line.sourceFlag?.key === "source_page" && line.sourceFlag?.value === sourcePage);
//       });
//       return Boolean(foundLine);
//     })
//   }else{
//     return requiredProducts.every(condition => {
//       const foundLine = cartLines.find(line => {
//         const variantId = getVariantId(line.merchandise.id);
//         return variantId === condition.id.toString() && line.quantity >= condition.quantity;
//       });
//       return Boolean(foundLine);
//     });
//   }
// }

// // --------------------
// // Bundle Quantity Calc
// // --------------------
// function findBundleQuantity(requiredProducts, cartLines) {
//   return Math.min(
//     ...requiredProducts.map(req => {
//       const line = cartLines.find(l => getVariantId(l.merchandise.id) === req.id.toString());
//       return Math.floor((line?.quantity || 0) / req.quantity);
//     })
//   );
// }

// // --------------------
// // Bundling Logic
// // --------------------
// function buildBundlingOperations(requiredProducts, cartLines, discountPercentage, bundleData, enablePageBasedDiscount, sourcePage) {
//   const bundleWrapperVariantId = bundleData.variants.edges[0].node.id;
//   const fullBundles = findBundleQuantity(requiredProducts, cartLines);
//   const operations = [];
//   const mergeBundleData = { cartLines: [] };

//   if (fullBundles === 0) return [];

//   requiredProducts.forEach(req => {
//     let line;
//     if(enablePageBasedDiscount){
//       line = cartLines.find(l => (getVariantId(l.merchandise.id) === req.id.toString()) && (l.sourceFlag?.key === "source_page" && l.sourceFlag?.value === sourcePage));
//     }else{
//       line = cartLines.find(l => (getVariantId(l.merchandise.id) === req.id.toString()) && l.sourceFlag === null );
//       // here if both type of items are present, we will are not applying discount on page based items
//       // but later we can add a check to apply discount on page based items as well (crateing 2 bundles symultaneously)
//     }
//     if (!line) return;

//     const leftoverQty = line.quantity - req.quantity * fullBundles;
//     mergeBundleData.cartLines.push({ cartLineId: line.id, quantity: line.quantity - leftoverQty });

//     if (leftoverQty > 0) {
//       operations.push(buildLineUpdate(line.id, line.cost.amountPerQuantity.amount));
//     }
//   });

//   operations.push({
//     linesMerge: {
//       cartLines: mergeBundleData.cartLines,
//       parentVariantId: bundleWrapperVariantId,
//       price: { percentageDecrease: { value: discountPercentage || 0 } }
//     }
//   });

//   return operations;
// }

// // --------------------
// // Non-Bundling Logic
// // --------------------
// function buildNonBundlingOperations(requiredProducts, cartLines, discountPercentage, limitToQuantity, enablePageBasedDiscount, sourcePage) {
//   return requiredProducts.map(req => {
//     let line;
//     if(enablePageBasedDiscount){
//       line = cartLines.find(l => (getVariantId(l.merchandise.id) === req.id.toString()) && (l.sourceFlag?.key === "source_page" && l.sourceFlag?.value === sourcePage));
//     }else{
//       line = cartLines.find(l => (getVariantId(l.merchandise.id) === req.id.toString()) && l.sourceFlag === null );
//       // here if both type of items are present, we will are not applying discount on page based items
//       // but later we can add a check to apply discount on page based items as well (crateing 2 bundles symultaneously)
//     }
//     if (!line) return null;

//     const pricePerUnit = parseFloat(line.cost.amountPerQuantity.amount);
//     let discountedPrice;

//     if (limitToQuantity && line.quantity > req.quantity) {
//       const totalCost = pricePerUnit * line.quantity;
//       const discountAmount = (pricePerUnit * req.quantity * discountPercentage) / 100;
//       discountedPrice = (totalCost - discountAmount) / line.quantity;
//     } else {
//       discountedPrice = pricePerUnit * (1 - discountPercentage / 100);
//     }

//     return buildLineUpdate(line.id, discountedPrice);
//   }).filter(Boolean);
// }

// // --------------------
// // Helpers
// // --------------------
// function buildLineUpdate(cartLineId, pricePerUnit) {
//   return {
//     lineUpdate: {
//       cartLineId,
//       price: {
//         adjustment: {
//           fixedPricePerUnit: {
//             amount: Number(pricePerUnit)
//           }
//         }
//       }
//     }
//   };
// }

// function getVariantId(merchandiseId) {
//   return merchandiseId.split("/").pop();
// }




























// // Setup your app’s test publication for the current development store so it can publish bundle wrapper-products properly in production mode.

// //adding a gift product using embed and update pricing in run.js
// // ON: 
// // -- get gift product, toggler, discount percentage from the app UI
// // -- save data on DB and Store metafield
// // -- fetch data from metafield in embed



// import { useFetcher, useLocation, useNavigation, useSubmit, useLoaderData } from "@remix-run/react";
// import { useState, useEffect } from "react";
// import {
//   Page,
//   Layout,
//   Card,
//   BlockStack,
//   Text,
//   Button,
//   Modal,
//   Avatar,
//   TextField,
//   Checkbox,
// } from "@shopify/polaris";
// import { TitleBar } from "@shopify/app-bridge-react";
// import { authenticate } from "../shopify.server";
// import prisma from "../db.server.js";
// import SliderToggle from "../components/toggler.jsx";
// import { createProduct, deleteProduct } from "../utils/CreateDeleteProduct.js";



// export async function loader({ request }) {
//   const { session } = await authenticate.admin(request);
//   const shop = session.shop;
//   const accessToken = session.accessToken;

//   try {
//     let conditionalDiscount = await prisma.conditionalDiscount.findUnique({
//       where: { id: shop },
//     });

//     // ✅ If no data found → return object with default empty values
//     if (!conditionalDiscount) {
//       conditionalDiscount = {
//         id: shop,
//         products: [],
//         discountPercentage: null,
//         limitToQuantity: null,
//         enableBundling: false,
//         bundleData: {},
//         enablePageBasedDiscount: false,
//         sourcePage: "",
//       };
//     }

//     const response = await fetch(
//       `https://${shop}/admin/api/2024-04/products.json?limit=50`,
//       {
//         headers: {
//           "X-Shopify-Access-Token": accessToken,
//           "Content-Type": "application/json",
//         },
//       }
//     );

//     if (!response.ok) return { products: [], conditionalDiscount };

//     const data = await response.json();

//     const products = data.products.map((p) => {
//       if (p.variants.length === 1) {
//         // ✅ Single variant → treat product as variant
//         const v = p.variants[0];
//         return {
//           id: v.id,
//           title: p.title,
//           image: p.image?.src,
//           price: v.price,
//           variants: [],
//         };
//       }

//       // ✅ Multi-variant → keep variants
//       return {
//         id: p.id,
//         title: p.title,
//         image: p.image?.src,
//         variants: p.variants.map((v) => ({
//           id: v.id,
//           title: v.title,
//           price: v.price,
//           image: v.image?.src || p.image?.src,
//         })),
//       };
//     });

//     return { products, conditionalDiscount };
//   } catch (err) {
//     console.error("Loader error:", err);
//     return {
//       products: [],
//       conditionalDiscount: {
//         id: shop,
//         products: [],
//         discountPercentage: null,
//         limitToQuantity: null,
//         enableBundling: false,
//         bundleId: null,
//       },
//     };
//   }
// }



// export async function action({ request }) {
//   switch (request.method) {
//     case "POST": {
//       const formData = await request.formData();
//       const selectedProducts = JSON.parse(formData.get("selectedProducts") || "[]");
//       const discountPercentage = JSON.parse(formData.get("discountPercentage") || 0);
//       const limitToQuantity = formData.get("limitToQuantity");
//       const enableBundling = formData.get("enableBundling");
//       const discountSetup = formData.get("discountSetup");
//       const bundleTitle = formData.get("bundleTitle");
//       const bundleId = formData.get("bundleId");
//       const enablePageBasedDiscount = formData.get("enablePageBasedDiscount");
//       const sourcePage = formData.get("sourcePage");
//       const transformerSetup = formData.get("transformerSetup");
//       const { session, admin } = await authenticate.admin(request);
//       const shop = session?.shop;
//       let bundleData = {};

//       try {
//         if (enableBundling === "true") {
//           if (!bundleTitle) return new Response(JSON.stringify({ status: "error", message: "Bundle title is required when bundling is enabled." }), { status: 400 });
//           // Create a new product for the bundle
//           bundleData = await createProduct(admin, bundleTitle)

//           console.log("Bundle product created:", bundleData);
//         } else {
//           await deleteProduct(admin, bundleId);
//         }

//         if (discountSetup) {
//           console.log("Discount setup initiated.", selectedProducts);

//           const updatedDiscountData = await prisma.conditionalDiscount.upsert({
//             where: { id: shop },
//             update: {
//               id: shop,
//               discountPercentage,
//               products: selectedProducts.map(p => ({
//                 id: p.id,
//                 quantity: p.quantity
//               })),
//               limitToQuantity: limitToQuantity === "true",
//               enableBundling: enableBundling === "true",
//               bundleData,
//               enablePageBasedDiscount: enablePageBasedDiscount === "true",
//               sourcePage
//             },
//             create: {
//               id: shop,
//               discountPercentage,
//               products: selectedProducts.map(p => ({
//                 id: p.id,
//                 quantity: p.quantity
//               })),
//               limitToQuantity: limitToQuantity === "true",
//               enableBundling: enableBundling === "true",
//               bundleData,
//               enablePageBasedDiscount: enablePageBasedDiscount === "true",
//               sourcePage
//             },
//           });


//           console.log("Updated conditional discount:", updatedDiscountData);

//           // Dynamically fetch CartTransform ID
//           const cartTransformId = await getCartTransformId(admin);

//           if (cartTransformId) {
//             await saveCartTransformMetafield(admin, cartTransformId, updatedDiscountData);
//             console.log("Updated CartTransform metafield.");
//           } else {
//             console.error("CartTransform ID not found.");
//           }

//           return new Response(JSON.stringify({ status: "ok" }), {
//             headers: { "Content-Type": "application/json" }
//           });
//         }

//         else if (transformerSetup) {
//           console.log("Transformer setup initiated.");
//           const response = await admin.graphql(`
//             mutation CartTransformCreate($functionId: String!, $blockOnFailure: Boolean!) {
//               cartTransformCreate(functionId: $functionId, blockOnFailure: $blockOnFailure) {
//                 userErrors {
//                   field
//                   message
//                 }
//                 cartTransform {
//                   id
//                 }
//               }
//             }
//           `, {
//             variables: {
//               functionId: "11b55f24-4f61-4dd6-a295-56410a93649e",
//               blockOnFailure: true
//             }
//           });

//           console.log("Transformer setup response:", await response.json());
//         }

//       } catch (error) {
//         console.error("DB Save Error:", error);
//         return new Response(JSON.stringify({ status: "error", message: error.message }), { status: 500 });
//       }
//     }

//     case "DELETE": {
//       return new Response(JSON.stringify({ status: "delete not implemented yet" }));
//     }

//     default:
//       return new Response(JSON.stringify({ error: "Method Not Allowed" }), { status: 405 });
//   }
// }

// // --- Utility Functions ---

// async function getCartTransformId(admin) {
//   const query = `
//     query {
//       cartTransforms(first: 1) {
//         edges {
//           node {
//             id
//             functionId
//           }
//         }
//       }
//     }
//   `;

//   const res = await admin.graphql(query);
//   const json = await res.json();
//   return json.data?.cartTransforms?.edges[0]?.node?.id || null;
// }

// async function saveCartTransformMetafield(admin, cartTransformId, updatedDiscountData) {

//   const { products, limitToQuantity, discountPercentage, enableBundling, bundleData, enablePageBasedDiscount, sourcePage } = updatedDiscountData;

//   const mutation = `
//     mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
//       metafieldsSet(metafields: $metafields) {
//         metafields {
//           id
//           namespace
//           key
//           value
//           type
//         }
//         userErrors {
//           field
//           message
//         }
//       }
//     }
//   `;

//   const variables = {
//     metafields: [
//       {
//         ownerId: cartTransformId,
//         namespace: "cart_transform",
//         key: "discount_conditions",
//         value: JSON.stringify({ products, limitToQuantity, discountPercentage, enableBundling, bundleData, enablePageBasedDiscount, sourcePage }),
//         type: "json"
//       }
//     ]
//   };

//   const res = await admin.graphql(mutation, { variables });
//   const json = await res.json();

//   if (json.data?.metafieldsSet?.userErrors?.length) {
//     throw new Error("Metafield save error: " + json.data.metafieldsSet.userErrors[0].message);
//   }
// }

// export default function ProductPickerPage() {
//   const { products, conditionalDiscount } = useLoaderData();
//   const fetcher = useFetcher();
//   const location = useLocation();

//   useEffect(() => {
//     setBundleData(conditionalDiscount.bundleData);
//   }, [conditionalDiscount.bundleData]);

//   const [active, setActive] = useState(false);
//   const [selectedProducts, setSelectedProducts] = useState(
//     products
//       .flatMap((p) =>
//         p.variants.length === 0
//           ? (() => {
//             const match = conditionalDiscount?.products?.find((cp) => cp.id === p.id);
//             return match ? [{ ...p, quantity: match.quantity || 1 }] : [];
//           })()
//           : p.variants.map((v) => {
//             const match = conditionalDiscount?.products?.find((cp) => cp.id === v.id);
//             return match
//               ? { ...v, productTitle: p.title, quantity: match.quantity || 1 }
//               : null;
//           })
//       )
//       .filter(Boolean)
//   );

//   const [discountPercentage, setDiscountPercentage] = useState(
//     conditionalDiscount?.discountPercentage || 0
//   );

//   const [limitToQuantity, setLimitToQuantity] = useState(conditionalDiscount.limitToQuantity || false);
//   const [enableBundling, setEnableBundling] = useState(conditionalDiscount.enableBundling || false);
//   const [enablePageBasedDiscount, setEnablePageBasedDiscount] = useState(conditionalDiscount.enablePageBasedDiscount || false);
//   const [giftData, setGiftData] = useState(conditionalDiscount.giftData || { enableGiftProduct: false, giftDiscount: 0, giftId: ""});
//   const [bundleData, setBundleData] = useState(conditionalDiscount.bundleData || {});
//   const [sourcePage, setSourcePage] = useState(conditionalDiscount.sourcePage || "");

//   useEffect(() => setActive(false), [location.pathname]);

//   const handleVariantToggle = (variant, product) => {
//     const already = selectedProducts.some((p) => p.id === variant.id);
//     setSelectedProducts((prev) =>
//       already
//         ? prev.filter((p) => p.id !== variant.id)
//         : [...prev, { ...variant, productTitle: product.title, quantity: 1 }]
//     );
//   };

//   const handleProductToggle = (product) => {
//     const already = selectedProducts.some((p) => p.id === product.id);
//     setSelectedProducts((prev) =>
//       already
//         ? prev.filter((p) => p.id !== product.id)
//         : [...prev, { ...product, quantity: 1 }]
//     );
//   };

//   const handleSave = () => {
//     fetcher.submit(
//       {
//         selectedProducts: JSON.stringify(selectedProducts),
//         discountPercentage,
//         discountSetup: "true",
//         limitToQuantity: limitToQuantity,
//         enableBundling,
//         bundleTitle: bundleData.title,
//         bundleId: conditionalDiscount.bundleData.id,
//         sourcePage: enablePageBasedDiscount ? sourcePage : "",
//         enablePageBasedDiscount
//       },
//       { method: "post" }
//     );
//   };

//   return (
//     <Page fullWidth>
//       <TitleBar title="Product Picker Example" />

//       <Layout>
//         <Layout.Section>
//           <Card sectioned>
//             <BlockStack gap="500">
//               <Button primary onClick={() => setActive(true)}>Products Selection</Button>

//               {selectedProducts.length > 0 && (
//                 <>
//                   <Text as="h3" variant="headingMd">Selected Products</Text>
//                   <BlockStack gap="300">
//                     {Object.values(
//                       selectedProducts.reduce((acc, item) => {
//                         const parentKey = item.productTitle || item.title;

//                         if (!acc[parentKey]) {
//                           acc[parentKey] = {
//                             parent: item.productTitle
//                               ? { title: item.productTitle, image: item.image }
//                               : { title: item.title, image: item.image },
//                             variants: [],
//                             isSingleVariant: !item.productTitle, // ✅ If no productTitle, it's single-variant
//                           };
//                         }

//                         acc[parentKey].variants.push(item);
//                         return acc;
//                       }, {})
//                     ).map(({ parent, variants, isSingleVariant }) => (
//                       <div key={parent.title} style={{ marginBottom: "1rem", }}>
//                         {isSingleVariant ? (
//                           // ✅ SINGLE VARIANT → Show just the product row
//                           <div
//                             style={{
//                               display: "flex",
//                               alignItems: "center",
//                               gap: "1rem",
//                               paddingBottom: "0.3rem",
//                             }}
//                           >
//                             <Avatar source={parent.image} alt={parent.title} />
//                             <div style={{ flex: 1 }}>
//                               <Text variant="bodyMd" fontWeight="bold">{parent.title}</Text>
//                             </div>
//                             <TextField
//                               label="Qty"
//                               type="number"
//                               min={1}
//                               value={variants[0].quantity.toString()}
//                               onChange={(val) =>
//                                 setSelectedProducts((prev) =>
//                                   prev.map((p) =>
//                                     p.id === variants[0].id
//                                       ? { ...p, quantity: Number(val) }
//                                       : p
//                                   )
//                                 )
//                               }
//                               autoComplete="off"
//                               labelHidden
//                               style={{ width: "60px" }}
//                             />
//                           </div>
//                         ) : (
//                           // ✅ MULTI VARIANT → Show parent + variants below
//                           <>
//                             <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
//                               <Avatar source={parent.image} alt={parent.title} />
//                               <Text variant="bodyMd" fontWeight="bold">{parent.title}</Text>
//                             </div>

//                             <div style={{ marginLeft: "2rem", marginTop: "0.5rem" }}>
//                               {variants.map((variant) => (
//                                 <div
//                                   key={variant.id}
//                                   style={{
//                                     display: "flex",
//                                     alignItems: "center",
//                                     gap: "1rem",
//                                     borderBottom: "1px solid #ddd",
//                                     paddingBottom: "0.3rem",
//                                     marginBottom: "0.3rem",
//                                   }}
//                                 >
//                                   <Avatar
//                                     source={variant.image || parent.image}
//                                     size="small"
//                                   />
//                                   <div style={{ flex: 1 }}>{variant.title}</div>
//                                   <TextField
//                                     label="Qty"
//                                     type="number"
//                                     min={1}
//                                     value={variant.quantity.toString()}
//                                     onChange={(val) =>
//                                       setSelectedProducts((prev) =>
//                                         prev.map((p) =>
//                                           p.id === variant.id
//                                             ? { ...p, quantity: Number(val) }
//                                             : p
//                                         )
//                                       )
//                                     }
//                                     autoComplete="off"
//                                     labelHidden
//                                     style={{ width: "60px" }}
//                                   />
//                                 </div>
//                               ))}
//                             </div>
//                           </>
//                         )}
//                       </div>
//                     ))}
//                   </BlockStack>



//                   <div style={{ marginTop: "1rem" }}>
//                     <TextField
//                       label="Enter Discount Percentage (%)"
//                       type="number"
//                       value={discountPercentage}
//                       onChange={(value) => {
//                         // Remove non-digits
//                         let intValue = value.replace(/\D/g, "");

//                         // Limit to 100
//                         if (intValue !== "") {
//                           intValue = Math.min(parseInt(intValue, 10), 100).toString();
//                         }

//                         setDiscountPercentage(intValue);
//                       }}
//                       autoComplete="off"
//                       inputMode="numeric" // helps show numeric keyboard on mobile
//                     />
//                   </div>

//                   <SliderToggle
//                     label="Limit discount to required quantity only"
//                     value={limitToQuantity}
//                     onChange={setLimitToQuantity}
//                   />

//                   <SliderToggle
//                     label="Enable bundling for discounted products"
//                     value={enableBundling}
//                     onChange={setEnableBundling}
//                   />

//                   {enableBundling && (
//                     <TextField
//                       label="Enter bundle title"
//                       type="text"
//                       value={bundleData.title}
//                       onChange={(value) => {
//                         setBundleData((prev) => ({ ...prev, title: value }));
//                       }}
//                     />
//                   )}

//                   <SliderToggle
//                     label="Enable Page Based Discount"
//                     value={enablePageBasedDiscount}
//                     onChange={setEnablePageBasedDiscount}
//                   />


//                   {enablePageBasedDiscount && (
//                     <TextField
//                       label="Enter Source Page attribute value"
//                       type="text"
//                       value={sourcePage}
//                       onChange={(value) => {
//                         setSourcePage((prev) => (value || "").trim());
//                       }}
//                     />
//                   )}




//                   <SliderToggle
//                     label="Enable Gift Product"
//                     value={giftData.enableGiftProduct}
//                     onChange={(value) => {
//                       setGiftData((prev) => ({ ...prev, enableGiftProduct: value }));
//                     }}
//                   />


//                   {giftData.enableGiftProduct && (
//                     // add a product selector for gift product-- limi to 1 : giftData.giftId
//                     <p></p>
//                   )}

//                   {giftData.enableGiftProduct && (
//                     <TextField
//                       label="Enter Discount for Gift Product"
//                       type="number"
//                       value={giftData.giftDiscount}
//                       onChange={(value) => {
//                         // Remove non-digits
//                         let intValue = value.replace(/\D/g, "");
//                         // Limit to 100
//                         if (intValue !== "") {
//                           intValue = Math.min(parseInt(intValue, 10), 100).toString();
//                         }
//                         setGiftData((prev) => ({ ...prev, giftDiscount: intValue }));
//                       }}
//                       autoComplete="off"
//                       inputMode="numeric"
//                     />
//                   )}

//                   <div style={{ marginTop: "1rem" }}>
//                     <Button primary onClick={handleSave}>Save Selection</Button>
//                   </div>
//                 </>
//               )}
//             </BlockStack>
//           </Card>
//         </Layout.Section>
//       </Layout>

//       {active && (
//         <Modal
//           open={active}
//           onClose={() => setActive(false)}
//           title="Add products"
//           primaryAction={{ content: "Done", onAction: () => setActive(false) }}
//           secondaryActions={[{ content: "Cancel", onAction: () => setActive(false) }]}
//         >
//           <Modal.Section>
//             {products.map((product) => {
//               if (product.variants.length === 0) {
//                 // ✅ Single variant product → Just one checkbox
//                 const isSelected = selectedProducts.some((p) => p.id === product.id);
//                 return (
//                   <div
//                     key={product.id}
//                     style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}
//                   >
//                     <Checkbox checked={isSelected} onChange={() => handleProductToggle(product)} />
//                     <Avatar source={product.image} alt={product.title} />
//                     <Text variant="bodyMd" fontWeight="bold">{product.title}</Text>
//                     <span style={{ marginLeft: "auto" }}>${product.price}</span>
//                   </div>
//                 );
//               }

//               // ✅ Multi-variant product
//               const allSelected = product.variants.every((v) =>
//                 selectedProducts.some((p) => p.id === v.id)
//               );

//               return (
//                 <div key={product.id} style={{ marginBottom: "1rem" }}>
//                   <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
//                     <Checkbox
//                       checked={allSelected}
//                       onChange={() => {
//                         if (allSelected) {
//                           setSelectedProducts((prev) =>
//                             prev.filter((p) => !product.variants.some((v) => v.id === p.id))
//                           );
//                         } else {
//                           setSelectedProducts((prev) => [
//                             ...prev,
//                             ...product.variants.filter((v) => !prev.some((p) => p.id === v.id))
//                               .map((v) => ({
//                                 ...v,
//                                 productTitle: product.title,
//                                 quantity: 1,
//                               })),
//                           ]);
//                         }
//                       }}
//                     />
//                     <Avatar source={product.image} alt={product.title} />
//                     <Text variant="bodyMd" fontWeight="bold">{product.title}</Text>
//                   </div>

//                   {/* ✅ Always visible variants */}
//                   <div style={{ marginLeft: "2rem", marginTop: "0.5rem" }}>
//                     {product.variants.map((variant) => {
//                       const isSelected = selectedProducts.some((p) => p.id === variant.id);
//                       return (
//                         <div
//                           key={variant.id}
//                           style={{
//                             display: "flex",
//                             alignItems: "center",
//                             gap: "8px",
//                             marginBottom: "4px",
//                           }}
//                         >
//                           <Checkbox
//                             checked={isSelected}
//                             onChange={() => handleVariantToggle(variant, product)}
//                           />
//                           <Avatar source={variant.image || product.image} size="small" />
//                           <span>{variant.title}</span>
//                           <span style={{ marginLeft: "auto" }}>${variant.price}</span>
//                         </div>
//                       );
//                     })}
//                   </div>
//                 </div>
//               );
//             })}
//           </Modal.Section>
//         </Modal>
//       )}
//     </Page>
//   );
// }
