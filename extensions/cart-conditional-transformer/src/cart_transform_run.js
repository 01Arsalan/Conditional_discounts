/**
 * @typedef {import("../generated/api").CartTransformRunInput} CartTransformRunInput
 * @typedef {import("../generated/api").CartTransformRunResult} CartTransformRunResult
 */

/**
 * Partial-consumption refactor:
 * - tracks remaining quantities per cart line
 * - bundles and gifts use linesMerge (which supports merging a sub-quantity)
 * - non-bundle discounts will:
 *     * use linesMerge into discount.splitVariantId when provided (preferred)
 *     * otherwise fall back to pro-rated lineUpdate for the entire line (legacy behavior)
 *
 * NOTE: To reliably have distinct prices for different quantities of the same variant,
 * include a splitVariantId (a variant to merge discounted quantities into) in the discount data.
 */

export function cartTransformRun(input) {
  const discounts = parseDiscounts(input);
  if (!discounts || discounts.length === 0) return { operations: [] };

  const originalCartLines = input.cart.lines || [];

  // map: cartLineId -> { line: <original line>, remaining: <qty> }
  const lineState = new Map();
  for (const ln of originalCartLines) {
    lineState.set(ln.id, { line: ln, remaining: Number(ln.quantity) });
  }

  // Only consider active discounts, sort by priority (ascending = higher priority), then by order.
  const activeDiscounts = discounts
    .filter(d => Boolean(d.enableDiscount))
    .sort((a, b) => {
      const pa = typeof a.priority === 'number' ? a.priority : 0;
      const pb = typeof b.priority === 'number' ? b.priority : 0;
      if (pa !== pb) return pa - pb;
      const oa = typeof a.order === 'number' ? a.order : 0;
      const ob = typeof b.order === 'number' ? b.order : 0;
      return oa - ob;
    })
    .slice(0, 5); // limit to 5 discounts

  const operations = [];

  // helper to get "available lines" based on remaining quantities and page constraints
  const getAvailableLines = (enablePageBasedDiscount, sourcePage) => {
    return Array.from(lineState.values())
      .filter(s => s.remaining > 0)
      .map(s => s.line)
      .filter(l => {
        if (enablePageBasedDiscount) {
          return l.sourceFlag?.key === "source_page" && l.sourceFlag?.value === sourcePage;
        } else {
          return l.sourceFlag == null;
        }
      });
  };

  for (const discount of activeDiscounts) {
    const enablePageBasedDiscount = Boolean(discount.pageConfig?.enablePageDiscount);
    const sourcePage = discount.pageConfig?.pageAttribute;

    const availableLines = getAvailableLines(enablePageBasedDiscount, sourcePage);

    // check conditions using remaining quantities
    if (!conditionsMetWithState(discount.products || [], lineState, enablePageBasedDiscount, sourcePage)) {
      continue;
    }

    if (discount.bundleConfig?.enableBundling) {
      const { ops, consumed } = buildBundlingOperationsForDiscountPartial(discount, lineState);
      if (ops.length) {
        operations.push(...ops);
        // consumed already applied to lineState inside function
      }
    } else {
      // non-bundling
      const { ops } = buildNonBundlingOperationsForDiscountPartial(discount, lineState);
      if (ops.length) {
        operations.push(...ops);
      }
    }

    // gift handling (partial): treat gift as its own "discount" that consumes only the gift variant quantity
    if (discount.giftConfig?.enableGiftProduct) {
      const { ops } = ensureGiftProductOperationForDiscountPartial(discount, lineState);
      if (ops.length) operations.push(...ops);
    }
  }

  return { operations };
}

// --------------------
// Parsing
// --------------------
function parseDiscounts(input) {
  const metafieldValue = input.cartTransform?.metafield?.value;
  if (!metafieldValue) return [];
  try {
    const parsed = JSON.parse(metafieldValue);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && typeof parsed === 'object') return [parsed];
    return [];
  } catch (e) {
    return [];
  }
}

// --------------------
// Condition checking using remaining qty state
// --------------------
function conditionsMetWithState(requiredProducts, lineState, enablePageBasedDiscount, sourcePage) {
  // if no required products -> considered met (page-only or gift-only discount)
  if (!requiredProducts || requiredProducts.length === 0) return true;

  return requiredProducts.every(req => {
    // find any line(s) having remaining >= req.quantity
    for (const { line, remaining } of lineState.values()) {
      const variantId = getVariantId(line.merchandise.id);
      const matchesSource = enablePageBasedDiscount
        ? (line.sourceFlag?.key === "source_page" && line.sourceFlag?.value === sourcePage)
        : (line.sourceFlag == null);

      if (matchesSource && variantId === req.id.toString() && remaining >= req.quantity) {
        return true;
      }
    }
    return false;
  });
}

// --------------------
// Bundling partial logic
// --------------------
function buildBundlingOperationsForDiscountPartial(discount, lineState) {
  const requiredProducts = discount.products || [];
  const discountPercentage = Number(discount.discountPercentage) || 0;
  const bundleData = discount.bundleConfig || {};
  const enablePageBasedDiscount = Boolean(discount.pageConfig?.enablePageDiscount);
  const sourcePage = discount.pageConfig?.pageAttribute;

  // wrapper variant id fallback chain (same as earlier)
  const wrapperVariantId =
    bundleData?.variants?.edges?.[0]?.node?.id ||
    bundleData?.variantId ||
    bundleData?.id;

  if (!requiredProducts || requiredProducts.length === 0) return { ops: [], consumed: [] };

  // Compute number of full bundles available considering remaining quantities
  const fullBundles = findBundleQuantityWithState(requiredProducts, lineState);
  if (fullBundles === 0) return { ops: [], consumed: [] };

  // For each required product, allocate across lines (supporting multiple cart lines for same variant)
  const mergeAllocations = []; // { cartLineId, quantity }
  const updatedLinesToReset = new Set(); // lines for which leftover changed and we may push a lineUpdate to preserve original price

  for (const req of requiredProducts) {
    let needed = req.quantity * fullBundles;
    // find lines matching variant and source constraints, iterate and allocate
    const candidateEntries = Array.from(lineState.entries())
      .map(([id, state]) => ({ id, line: state.line, remaining: state.remaining }))
      .filter(e => {
        const variantId = getVariantId(e.line.merchandise.id);
        const matchesSource = enablePageBasedDiscount
          ? (e.line.sourceFlag?.key === "source_page" && e.line.sourceFlag?.value === sourcePage)
          : (e.line.sourceFlag == null);
        return matchesSource && variantId === req.id.toString() && e.remaining > 0;
      });

    for (const entry of candidateEntries) {
      if (needed <= 0) break;
      const take = Math.min(entry.remaining, needed);
      if (take <= 0) continue;
      mergeAllocations.push({ cartLineId: entry.id, quantity: take });
      // decrement state
      const s = lineState.get(entry.id);
      s.remaining -= take;
      needed -= take;
      updatedLinesToReset.add(entry.id);
    }

    if (needed > 0) {
      // something went wrong — we expected fullBundles but couldn't allocate; rollback allocations and abort
      // rollback
      for (const alloc of mergeAllocations) {
        const s = lineState.get(alloc.cartLineId);
        s.remaining += alloc.quantity;
      }
      return { ops: [], consumed: [] };
    }
  }

  // if wrapperVariantId missing -> abort
  if (!wrapperVariantId) {
    // rollback
    for (const alloc of mergeAllocations) {
      const s = lineState.get(alloc.cartLineId);
      s.remaining += alloc.quantity;
    }
    return { ops: [], consumed: [] };
  }

  const ops = [];

  // For any lines where we reduced remaining but there is leftover, push a lineUpdate to ensure leftover keeps the original per-unit price.
  // (This mirrors previous behavior; without updating the leftover price it typically remains unchanged, but setting it explicitly avoids surprises.)
  for (const lineId of updatedLinesToReset) {
    const state = lineState.get(lineId);
    // If the remaining quantity is zero, no leftover to reset.
    if (state.remaining <= 0) continue;
    const origPrice = Number(state.line.cost.amountPerQuantity.amount);
    // We'll set the leftover line to the original price explicitly.
    ops.push(buildLineUpdate(lineId, origPrice));
  }

  // Finally push the linesMerge for the bundle using the allocations
  ops.push({
    linesMerge: {
      cartLines: mergeAllocations,
      parentVariantId: wrapperVariantId,
      price: { percentageDecrease: { value: discountPercentage || 0 } }
    }
  });

  return { ops, consumed: mergeAllocations.map(a => a.cartLineId) };
}

function findBundleQuantityWithState(requiredProducts, lineState) {
  // For each required product, compute how many "sets" can be made from total remaining across matching lines
  const counts = requiredProducts.map(req => {
    // sum remaining across lines for this variant
    const totalRemaining = Array.from(lineState.values())
      .filter(s => getVariantId(s.line.merchandise.id) === req.id.toString())
      .reduce((sum, s) => sum + s.remaining, 0);
    if (req.quantity <= 0) return 0;
    return Math.floor(totalRemaining / req.quantity);
  });
  if (counts.length === 0) return 0;
  return Math.min(...counts);
}

// --------------------
// Non-bundling partial logic
// --------------------
function buildNonBundlingOperationsForDiscountPartial(discount, lineState) {
  const requiredProducts = discount.products || [];
  const discountPercentage = Number(discount.discountPercentage) || 0;
  const limitToQuantity = Boolean(discount.limitToQuantity);
  const enablePageBasedDiscount = Boolean(discount.pageConfig?.enablePageDiscount);
  const sourcePage = discount.pageConfig?.pageAttribute;

  const ops = [];

  // Preferable: a discount can provide splitVariantId inside discount.splitConfig.variantId
  // If present, we'll linesMerge the consumed quantities into splitVariantId and set percentageDecrease.
  const splitVariantId = discount.splitConfig?.variantId || null;

  for (const req of requiredProducts) {
    // compute how many units we should consume for this discount
    // If limitToQuantity -> consume up to req.quantity (across lines).
    // If not limitToQuantity -> consume as much as available (all remaining).
    let needed = limitToQuantity ? req.quantity : null; // null means consume all available across lines
    // gather candidate entries that match variant and source
    const candidates = Array.from(lineState.entries())
      .map(([id, st]) => ({ id, line: st.line, remaining: st.remaining }))
      .filter(e => {
        const variantId = getVariantId(e.line.merchandise.id);
        const matchesSource = enablePageBasedDiscount
          ? (e.line.sourceFlag?.key === "source_page" && e.line.sourceFlag?.value === sourcePage)
          : (e.line.sourceFlag == null);
        return matchesSource && variantId === req.id.toString() && e.remaining > 0;
      });

    if (candidates.length === 0) continue;

    // If not limitToQuantity, we will try to consume all available quantities across all candidates.
    // If limitToQuantity, we will consume up to `needed` across candidates.
    const allocations = []; // { cartLineId, quantity, origPrice }
    for (const cand of candidates) {
      if (needed === 0) break;
      const take = needed === null ? cand.remaining : Math.min(cand.remaining, needed);
      if (take <= 0) continue;
      allocations.push({ cartLineId: cand.id, quantity: take, origPrice: Number(cand.line.cost.amountPerQuantity.amount) });
      // decrement state now (we simulate)
      const st = lineState.get(cand.id);
      st.remaining -= take;
      if (needed !== null) needed -= take;
      if (needed === 0) break;
    }

    if (allocations.length === 0) continue;

    if (splitVariantId) {
      // Use linesMerge to move allocated quantities into the splitVariant with percentageDecrease price
      ops.push({
        linesMerge: {
          cartLines: allocations.map(a => ({ cartLineId: a.cartLineId, quantity: a.quantity })),
          parentVariantId: splitVariantId,
          price: { percentageDecrease: { value: discountPercentage || 0 } }
        }
      });
      // For any source cart lines that now have leftover (state.remaining > 0) we may optionally push a lineUpdate to set the leftover price unchanged.
      for (const a of allocations) {
        const st = lineState.get(a.cartLineId);
        if (st.remaining > 0) {
          ops.push(buildLineUpdate(a.cartLineId, Number(st.line.cost.amountPerQuantity.amount)));
        }
      }
    } else {
      // No split variant available -> fallback to pro-rated approach per original logic.
      // We'll apply a pro-rated per-unit price for each affected cart line (this will affect the whole remaining quantity on that line).
      // NOTE: This means subsequent discounts cannot be limited to the leftover quantity of the same physical cart line without a split variant.
      for (const a of allocations) {
        const st = lineState.get(a.cartLineId);
        // if allocation consumed entire original remaining (i.e., a.quantity equals original line quantity),
        // we can safely set a discounted price for the entire line.
        const originalLineQty = Number(st.line.quantity);
        // But careful: st.line.quantity is the original full quantity. We reduced st.remaining above.
        // The quantity that remains after allocation is st.remaining. The allocated portion is a.quantity.
        if (a.quantity === originalLineQty) {
          // whole line consumed -> set discounted price
          const discountedPrice = Number(st.line.cost.amountPerQuantity.amount) * (1 - discountPercentage / 100);
          ops.push(buildLineUpdate(a.cartLineId, discountedPrice));
          // st.remaining already 0
        } else {
          // Partial allocation on a line but no split variant provided. We'll compute a per-unit price
          // that reflects discount applied to `a.quantity` units across the entire line so the cart can still represent a single per-unit price.
          // This matches prior behavior and is only a fallback.
          const totalQty = originalLineQty;
          const pricePerUnit = Number(st.line.cost.amountPerQuantity.amount);
          const totalCost = pricePerUnit * totalQty;
          const discountAmount = (pricePerUnit * a.quantity * discountPercentage) / 100;
          const newPerUnit = (totalCost - discountAmount) / totalQty;
          ops.push(buildLineUpdate(a.cartLineId, newPerUnit));
          // Because we applied the per-unit change across the line, to avoid later discounts touching leftover (since it's now co-mingled),
          // we set remaining to 0 to indicate "this line has been consumed for further discounts" — this aligns with fallback semantics.
          st.remaining = 0;
        }
      }
    }
  }

  return { ops };
}

// --------------------
// Gift product partial logic
// --------------------
function ensureGiftProductOperationForDiscountPartial(discount, lineState) {
  const giftData = discount.giftConfig || {};
  const gift = (giftData.giftProduct && giftData.giftProduct[0]) || null;
  if (!gift || !gift.id) return { ops: [] };

  const giftVariantId = gift.id.toString();

  // find lines that match gift variant with remaining > 0
  const candidate = Array.from(lineState.entries())
    .map(([id, s]) => ({ id, line: s.line, remaining: s.remaining }))
    .find(e => getVariantId(e.line.merchandise.id) == giftVariantId && e.remaining > 0);

  if (!candidate) return { ops: [] };

  // We'll consume only up to candidate.remaining or gift.quantity (if specified)
  const needed = (gift.quantity && gift.quantity > 0) ? gift.quantity : 1;
  const take = Math.min(candidate.remaining, needed);
  if (take <= 0) return { ops: [] };

  // decrement
  const state = lineState.get(candidate.id);
  state.remaining -= take;

  const giftPrice = Number(gift.price) - (Number(gift.price) * (Number(giftData.giftDiscount) || 0) / 100);

  // If take is equal to original line quantity, just lineUpdate; otherwise if a split variant is provided in giftData we can merge.
  const splitVariantId = giftData.splitVariantId || null;
  const ops = [];

  if (splitVariantId) {
    ops.push({
      linesMerge: {
        cartLines: [{ cartLineId: candidate.id, quantity: take }],
        parentVariantId: splitVariantId,
        price: { fixed: { amount: giftPrice } } // using fixed price for gift line (safer)
      }
    });
    if (state.remaining > 0) {
      ops.push(buildLineUpdate(candidate.id, Number(state.line.cost.amountPerQuantity.amount)));
    }
  } else {
    // fallback: if take === original qty, set line price; otherwise set per-unit for the whole line (fallback)
    const originalQty = Number(state.line.quantity);
    if (take === originalQty) {
      ops.push(buildLineUpdate(candidate.id, giftPrice));
    } else {
      // pro-rate across the whole line (fallback)
      const totalQty = originalQty;
      const pricePerUnit = Number(state.line.cost.amountPerQuantity.amount);
      const totalCost = pricePerUnit * totalQty;
      const discountAmount = (pricePerUnit * take * (Number(giftData.giftDiscount) || 0)) / 100;
      const newPerUnit = (totalCost - discountAmount) / totalQty;
      ops.push(buildLineUpdate(candidate.id, newPerUnit));
      state.remaining = 0;
    }
  }

  return { ops };
}

// --------------------
// Helpers
// --------------------
function buildLineUpdate(cartLineId, pricePerUnit) {
  return {
    lineUpdate: {
      cartLineId,
      price: {
        adjustment: {
          fixedPricePerUnit: {
            amount: Number(pricePerUnit)
          }
        }
      }
    }
  };
}

function getVariantId(merchandiseId) {
  if (!merchandiseId || typeof merchandiseId !== 'string') return '';
  return merchandiseId.split("/").pop();
}
