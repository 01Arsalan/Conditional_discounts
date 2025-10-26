console.log("✅ Conditional Discounts app embed loaded");

// --------------------
// Utility Functions
// --------------------
function getVariantId(merchandiseId) {
  if (typeof merchandiseId === 'string' && merchandiseId.startsWith('gid://')) {
    return merchandiseId.split('/').pop();
  }
  return merchandiseId?.toString();
}

async function fetchCart() {
  try {
    await new Promise(resolve => setTimeout(resolve, 500));
    const res = await window.__origFetch("/cart.js", { credentials: "same-origin" });
    return await res.json();
  } catch (err) {
    console.error("❌ Failed to fetch cart:", err);
    return null;
  }
}

function findCartItemByVariantId(cartItems, variantId) {
  return cartItems.find(item => {
    const possibleIds = [
      item.variant_id,
      item.id,
      item.variant_id?.toString(),
      item.id?.toString(),
      getVariantId(item.variant_id),
      getVariantId(item.id)
    ].filter(Boolean);
    return possibleIds.some(id => id === variantId);
  });
}

// --------------------
// Condition Checking
// --------------------
function conditionsMet(requiredProducts, cartLines, enablePageBasedDiscount, sourcePage) {
  const giftConfig = window.__CD_GIFT_CONFIG_RAW;
  const bundleData = giftConfig?.bundleData;

  // Bundle shortcut
  if (bundleData?.variants?.edges?.length > 0) {
    const bundleVariantId = getVariantId(bundleData.variants.edges[0].node.id);
    if (findCartItemByVariantId(cartLines, bundleVariantId)) {
      return true;
    }
  }

  // Page-based discount
  if (enablePageBasedDiscount === "true") {
    return requiredProducts.every(condition => {
      return cartLines.some(line => {
        const lineVariantId = line.variant_id || line.id;
        const lineQuantity = line.quantity || 0;
        return (
          lineVariantId === condition.id &&
          lineQuantity >= condition.quantity &&
          line.properties?.source_page === sourcePage
        );
      });
    });
  }

  // Standard discount
  return requiredProducts.every(condition => {
    return cartLines.some(line => {
      const lineVariantId = line.variant_id || line.id;
      const lineQuantity = line.quantity || 0;
      return (
        lineVariantId === condition.id &&
        lineQuantity >= condition.quantity
      );
    });
  });
}

// --------------------
// Gift Product Logic
// --------------------
async function removeGiftProductsFromCart(giftProducts, cartItems) {
  for (const gift of giftProducts) {
    const giftVariantId = getVariantId(gift.id);
    const existingGift = findCartItemByVariantId(cartItems, giftVariantId);
    if (existingGift) {
      await fetch('/cart/change.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: existingGift.key || existingGift.id,
          quantity: 0
        })
      });
      return true;
    }
  }
}

async function ensureGiftProductsInCart(giftProducts, cartItems, giftDiscount) {
  for (const gift of giftProducts) {
    const giftVariantId = getVariantId(gift.id);
    const existingGift = findCartItemByVariantId(cartItems, giftVariantId);

    if (existingGift) {
      if (existingGift.quantity !== gift.quantity) {
        await fetch('/cart/change.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: existingGift.key || existingGift.id,
            quantity: gift.quantity
          })
        });
      }
    } else {
      await fetch('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [{
            id: gift.id,
            quantity: gift.quantity
          }],
          attributes: {
            '_gift_product': 'true',
            '_gift_title': gift.title,
            '_gift_discount': giftDiscount
          }
        })
      });
      return true;
    }
  }
}

// --------------------
// Main Gift Cart Handler
// --------------------
async function addGiftToCart() {
  if (window.__processingGiftProducts) {
    return;
  }
  window.__processingGiftProducts = true;

  try {
    const giftConfig = window.__CD_GIFT_CONFIG_RAW;
    if (!giftConfig || !giftConfig.giftData?.enableGiftProduct) return;

    const { products: requiredProducts, giftData, pageBasedDiscount } = giftConfig;
    const { enablePageBasedDiscount, sourcePage } = pageBasedDiscount;
    const cart = await fetchCart();
    const cartItems = cart?.items || [];
    let giftAdded = false;
    let giftRemoved = false;

    console.log("🎁 Gift product logic executed, cart.", cart);

    if (!conditionsMet(requiredProducts, cartItems, enablePageBasedDiscount, sourcePage)) {
      giftRemoved = await removeGiftProductsFromCart(giftData.giftProduct, cartItems);
      if (giftRemoved) {
        document.dispatchEvent(new Event('cart:giftAdded', { detail: cart }))
      }
      return;
    }

    giftAdded = await ensureGiftProductsInCart(giftData.giftProduct, cartItems, giftData.giftDiscount);

    console.log("🎁 Gift product logic executed.", giftRemoved, giftAdded);
    if (giftAdded) {
      document.dispatchEvent(new Event('cart:giftAdded', { detail: cart }))
    }
    if (window.__CD_CART_REFRESH_ENABLED === true) {
      refreshCartSection();
    }

  } finally {
    setTimeout(() => {
      window.__processingGiftProducts = false;
    }, 500);
  }
}

// --------------------
// Cart Event Listeners
// --------------------
(function () {
  async function notifyCartChange() {
    const cart = await fetchCart();
    if (cart) {
      window.dispatchEvent(new CustomEvent("cart:changed", { detail: cart }));
    }
  }

  window.__origFetch = window.fetch;
  window.fetch = async function (...args) {
    const res = await window.__origFetch.apply(this, args);
    try {
      const url = args[0]?.toString() || "";
      if (/\/cart\/(add|change|update|clear)/.test(url) && !window.__processingGiftProducts) {
        setTimeout(notifyCartChange, 200);
      }
    } catch (err) { }
    return res;
  };

  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this._isCartRequest = url.includes("/cart");
    return origOpen.apply(this, [method, url, ...rest]);
  };

  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (body) {
    if (this._isCartRequest) {
      this.addEventListener("load", () => {
        if (!window.__processingGiftProducts) {
          setTimeout(notifyCartChange, 200);
        }
      });
    }
    return origSend.apply(this, arguments);
  };

  document.addEventListener("submit", (e) => {
    const form = e.target;
    if (form.action && form.action.includes("/cart")) {
      setTimeout(notifyCartChange, 300);
    }
  }, true);

  document.addEventListener("change", (e) => {
    const input = e.target;
    if (input.name === "quantity" && input.closest("form[action*='/cart']")) {
      setTimeout(notifyCartChange, 300);
    }
  }, true);

  document.addEventListener("click", (e) => {
    const el = e.target.closest("a, button");
    if (!el) return;
    const href = el.getAttribute("href");
    if (href && href.includes("/cart")) {
      setTimeout(notifyCartChange, 300);
    }
    if (el.hasAttribute("data-ajax-add-to-cart")) {
      setTimeout(notifyCartChange, 300);
    }
  }, true);

  window.addEventListener("cart:changed", (e) => {
    if (!window.__processingGiftProducts) {
      addGiftToCart();
    }
  });
})();

addGiftToCart();


/* Refresh cart section Logic */

function refreshCartSection() {
  const cartDrawer = document.querySelector(`${window.__CD_CART_ITEMS_WRAPPER}`);
  if (cartDrawer) {
    const sectionId = window.__CD_GIFT_SECTION_ID.replace(/^#/, ''); // remove # if present
    fetch(`/?section_id=${sectionId}`)
      .then((res) => res.text())
      .then((html) => {
        // Parse the returned HTML and find the wrapper element
        const tempDiv = document.createElement('div'); ßß
        tempDiv.innerHTML = html;
        const newContent = tempDiv.querySelector(`${window.__CD_CART_ITEMS_WRAPPER}`);
        if (newContent) {
          cartDrawer.innerHTML = newContent.innerHTML;
        }
      });
  }
}

