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

//   const { products, enableBundling, discountPercentage, limitToQuantity, bundleData, enablePageBasedDiscount, sourcePage, giftData } = discountConditions;
//   const cartLines = input.cart.lines;

//   if (!conditionsMet(products, cartLines, enablePageBasedDiscount, sourcePage)) return { operations: [] };

//   const operations = enableBundling
//     ? buildBundlingOperations(products, cartLines, discountPercentage, bundleData, enablePageBasedDiscount, sourcePage)
//     : buildNonBundlingOperations(products, cartLines, discountPercentage, limitToQuantity, enablePageBasedDiscount, sourcePage);

//   giftData?.enableGiftProduct && operations.push(...ensureGiftProductOperation(giftData, cartLines));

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
//   } else {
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
//     if (enablePageBasedDiscount) {
//       line = cartLines.find(l => (getVariantId(l.merchandise.id) === req.id.toString()) && (l.sourceFlag?.key === "source_page" && l.sourceFlag?.value === sourcePage));
//     } else if (enablePageBasedDiscount == false) {
//       line = cartLines.find(l => (getVariantId(l.merchandise.id) === req.id.toString()) && l.sourceFlag === null);
//       // here if both type of items are present, we will are not applying discount on page based items
//       // but later we can add a check to apply discount on page based items as well (crateing 2 bundles symultaneously)
//     } else {
//       // if enablePageBasedDiscount is false and we are gettting products with sourceFlag, then we will not apply bundling, as pageBased discount is not enabled is set to false. we will not do anything in this case.
//       return
//     }

//     if (!line) return;

//     const leftoverQty = line.quantity - req.quantity * fullBundles;
//     mergeBundleData.cartLines.push({ cartLineId: line.id, quantity: line.quantity - leftoverQty });

//     if (leftoverQty > 0) {
//       operations.push(buildLineUpdate(line.id, line.cost.amountPerQuantity.amount));
//     }
//   });

//   if (mergeBundleData.cartLines.length !== requiredProducts.length) return [];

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
//     if (enablePageBasedDiscount) {
//       line = cartLines.find(l => (getVariantId(l.merchandise.id) === req.id.toString()) && (l.sourceFlag?.key === "source_page" && l.sourceFlag?.value === sourcePage));
//     } else {
//       line = cartLines.find(l => (getVariantId(l.merchandise.id) === req.id.toString()) && l.sourceFlag === null);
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
// // Gift Product Logic
// // --------------------

// function ensureGiftProductOperation(giftData, cartLines) {
//   const gift = giftData.giftProduct[0];
//   if (!gift || !gift.id) return [];

//   const giftVariantId = gift.id;
//   const existingGiftLine = cartLines.find(line => {
//     const itemVariantId = getVariantId(line.merchandise.id);
//     return itemVariantId == giftVariantId;
//   });

//   if (!existingGiftLine) return [];

//   const giftPrice = Number(gift.price) - (Number(gift.price) * (Number(giftData.giftDiscount) || 0) / 100);
//   return [buildLineUpdate(existingGiftLine.id, giftPrice || 0)];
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




























