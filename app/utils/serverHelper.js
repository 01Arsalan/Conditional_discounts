// --- Utility Functions ---

export async function CreateCartTransform(admin) {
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

    const data =  await response.json();
    console.log("Transformer setup response:", data);
    return data;
}


export async function getCartTransformId(admin) {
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

export async function saveCartTransformMetafield(admin, cartTransformId, rules) {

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
                value: JSON.stringify(rules),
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






// Bundle product setup

let _publicationIdCache = null;

/**
 * Fetch publications (safe fields only) and return a list of publication nodes.
 */
async function getPublications(admin, first = 20) {
    try {
        const q = `
      query getPublications($first: Int!) {
        publications(first: $first) {
          edges {
            node {
              id
              name
              autoPublish
              supportsFuturePublishing
              catalog { id title }
            }
          }
        }
      }
    `;
        const res = await admin.graphql(q, { variables: { first } });
        const json = await res.json();
        return (json?.data?.publications?.edges || []).map(e => e.node);
    } catch (err) {
        console.warn('getPublications error:', err && err.message ? err.message : err);
        return [];
    }
}

async function getOnlineStorePublicationId(admin) {
    if (_publicationIdCache) return _publicationIdCache;

    const pubs = await getPublications(admin, 20);
    if (!pubs || !pubs.length) return null;

    const match = pubs.find(p => p.name && /online\s*store/i.test(p.name))
        || pubs.find(p => (p.catalog?.title || '').toLowerCase().includes('online'))
        || pubs.find(p => p.name && /online/i.test(p.name))
        || pubs[0];

    if (match) {
        _publicationIdCache = match.id;
        return match.id;
    }
    return null;
}

/**
 * publishToOnlineStore:
 * - Try publishablePublishToCurrentChannel first.
 * - If that fails due to missing app publication, fallback to publishablePublish with publicationId.
 *
 * Important fix: publishablePublish's `input` is an array [PublicationInput!]!, so we pass input: [{ publicationId }]
 *
 * Returns { ok: boolean, reason?: string, errors?: any, payload?: any }
 */
async function publishToOnlineStore(admin, productGid) {
    // 1) Try publishablePublishToCurrentChannel
    try {
        const toCurrentMutation = `
      mutation publishToCurrent($id: ID!) {
        publishablePublishToCurrentChannel(id: $id) {
          publishable {
            ... on Product { id title }
            availablePublicationsCount { count }
            resourcePublicationsCount { count }
            publishedOnCurrentPublication
          }
          userErrors { field message }
        }
      }
    `;
        const res = await admin.graphql(toCurrentMutation, { variables: { id: productGid } });
        const json = await res.json();
        const payload = json?.data?.publishablePublishToCurrentChannel;
        const errs = payload?.userErrors || [];
        if (!errs.length && payload) return { ok: true, payload };

        if (errs.length) {
            const noAppPub = errs.some(e => /doesn't have a publication for this shop/i.test(e.message || ''));
            if (!noAppPub) return { ok: false, reason: 'userErrors', errors: errs, payload };
            console.warn('publishablePublishToCurrentChannel: app has no publication on this shop; will try explicit publish.');
        }
    } catch (err) {
        console.warn('publishToCurrentChannel attempt failed (will fallback):', err && err.message ? err.message : err);
        // continue to fallback
    }

    // 2) Fallback: publishablePublish with explicit publicationId (requires write_publications)
    try {
        const publicationId = await getOnlineStorePublicationId(admin);
        if (!publicationId) {
            return { ok: false, reason: 'no-publications-found' };
        }

        // NOTE: publishablePublish expects `input` to be a list of PublicationInput objects.
        const publishMutation = `
      mutation publishToSpecific($id: ID!, $input: [PublicationInput!]!) {
        publishablePublish(id: $id, input: $input) {
          publishable {
            ... on Product { id title }
            availablePublicationsCount { count }
            resourcePublicationsCount { count }
          }
          userErrors { field message }
        }
      }
    `;

        // pass input as an array containing one PublicationInput
        const vars = { id: productGid, input: [{ publicationId }] };
        const publishRes = await admin.graphql(publishMutation, { variables: vars });
        const publishData = await publishRes.json();

        const payload = publishData?.data?.publishablePublish;
        const pErrs = payload?.userErrors || [];
        if (pErrs.length) {
            return { ok: false, reason: 'userErrors', errors: pErrs, payload };
        }
        return { ok: true, payload };
    } catch (err) {
        console.error('publishablePublish fallback failed:', err && err.message ? err.message : err);
        return { ok: false, reason: 'exception', error: err };
    }
}

/* -------------------- createProduct / deleteProduct (same shapes, publish fire-and-forget) -------------------- */

export async function createProduct(admin, title, bundleProductIndex, publish = true ) {
  let handle = "conditional-bundle-wrapper" + `${bundleProductIndex}`;

  console.log("Processing product create/update:", { title, handle });

  const checkQuery = `
    query getProductByHandle($handle: String!) {
      productByHandle(handle: $handle) {
        id
        title
        handle
        variants(first: 1) { edges { node { id } } }
      }
    }
  `;

  try {
    const checkResponse = await admin.graphql(checkQuery, { variables: { handle } });
    const checkData = await checkResponse.json();

    if (checkData.data?.productByHandle) {
      const existing = checkData.data.productByHandle;
      console.log("Product already exists:", existing.id, existing.title);

      if (existing.title !== title) {
        // update title
        const mutation = `
          mutation productUpdate($input: ProductInput!) {
            productUpdate(input: $input) {
              product {
                id
                title
                handle
                variants(first: 1) { edges { node { id } } }
              }
              userErrors { field message }
            }
          }
        `;
        const variables = { input: { id: existing.id, title } };
        const response = await admin.graphql(mutation, { variables });
        const data = await response.json();

        if (data.data?.productUpdate?.userErrors?.length) {
          console.error("Shopify productUpdate errors:", data.data.productUpdate.userErrors);
          return null;
        }

        const product = data.data.productUpdate.product;
        // publish fire-and-forget
        if (publish) {
          (async () => {
            try {
              const pubRes = await publishToOnlineStore(admin, product.id);
              if (!pubRes.ok) console.warn('Publish warning (update):', pubRes);
            } catch (e) { console.warn('Publish attempt threw (update):', e); }
          })();
        }

        const firstVariantId = product.variants?.edges?.[0]?.node?.id || null;
        return { productId: product.id, variantId: firstVariantId, title: product.title, handle: product.handle };
      }

      // existing, publish attempt
      if (publish) {
        (async () => {
          try {
            const pubRes = await publishToOnlineStore(admin, existing.id);
            if (!pubRes.ok) console.warn('Publish warning (exists):', pubRes);
          } catch (e) { console.warn('Publish attempt threw (exists):', e); }
        })();
      }

      const firstVariantId = existing.variants?.edges?.[0]?.node?.id || null;
      return { productId: existing.id, variantId: firstVariantId, title: existing.title, handle: existing.handle };
    }
  } catch (err) {
    console.error('Error checking existing product:', err && err.message ? err.message : err);
    return null;
  }

  const createMutation = `
    mutation productCreate($title: String!, $handle: String!) {
      productCreate(input: { title: $title, handle: $handle }) {
        product {
          id
          title
          handle
          variants(first: 1) { edges { node { id } } }
        }
        userErrors { field message }
      }
    }
  `;

  try {
    const variables = { title, handle };
    const createResponse = await admin.graphql(createMutation, { variables });
    const createData = await createResponse.json();

    if (createData.data?.productCreate?.userErrors?.length) {
      console.error("Shopify productCreate errors:", createData.data.productCreate.userErrors);
      return null;
    }

    const product = createData.data.productCreate.product;

    if (publish) {
      (async () => {
        try {
          const pubRes = await publishToOnlineStore(admin, product.id);
          if (!pubRes.ok) console.warn('Publish warning (create):', pubRes);
        } catch (e) { console.warn('Publish attempt threw (create):', e); }
      })();
    }

    const firstVariantId = product.variants?.edges?.[0]?.node?.id || null;
    return { productId: product.id, variantId: firstVariantId, title: product.title, handle: product.handle };
  } catch (err) {
    console.error('Error during product create:', err && err.message ? err.message : err);
    return null;
  }
}

export async function deleteProduct(admin, productId) {
    if (!productId) return {};

    console.log("Bundle product deletion initiated:", productId);
    const mutation = `
    mutation productDelete($input: ProductDeleteInput!) {
      productDelete(input: $input) {
        deletedProductId
        userErrors { field message }
      }
    }
  `;

    try {
        const variables = { input: { id: productId } };
        const response = await admin.graphql(mutation, { variables });
        const data = await response.json();

        if (data.data?.productDelete?.userErrors?.length) {
            console.error("Shopify productDelete errors:", data.data.productDelete.userErrors);
            return null;
        }

        return data.data.productDelete || null;
    } catch (err) {
        console.error('Error during product delete:', err && err.message ? err.message : err);
        return null;
    }
}




// gift setup


async function getShopId(admin) {
  try {
    const q = `
      query {
        shop {
          id
          name
          myshopifyDomain
        }
      }
    `;
    const res = await admin.graphql(q);
    const json = await res.json();
    return json?.data?.shop?.id || null;
  } catch (err) {
    console.warn("getShopId error:", err?.message || err);
    return null;
  }
}

export async function saveShopMetafield(admin, namespace, key, value, type = "json") {


// check if data is being saved
// const q = `
//   query {
//     shop {
//       metafield(namespace: "conditional_discount", key: "discount_conditions") {
//         id
//         value
//         type
//       }
//     }
//   }
// `;
// const res = await admin.graphql(q);
// const json = await res.json();
// console.log('METAFIELD (admin):', json?.data?.shop?.metafield);

// return






  try {
    const shopId = await getShopId(admin);
    if (!shopId) {
      console.error("Failed to retrieve shop ID.");
      return null;
    }

    // Prepare value according to type
    let metafieldValue;
    if (type === "json") {
      try {
        metafieldValue = JSON.stringify(value);
      } catch (e) {
        console.warn("Failed to stringify value for json type:", e);
        metafieldValue = JSON.stringify({}); // fallback to empty object
      }
    } else {
      // ensure it's a string for non-json types
      metafieldValue = typeof value === "string" ? value : String(value ?? "");
    }

    const mutation = `
      mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields {
            id
            namespace
            key
            type
            value
            ownerType
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    console.log("Saving metafield:", metafieldValue );

    const variables = {
      metafields: [
        {
          ownerId: shopId, // must be a global id like "gid://shopify/Shop/123"
          namespace,
          key,
          type,
          value: JSON.stringify(metafieldValue),
        },
      ],
    };

    const res = await admin.graphql(mutation, { variables });
    const json = await res.json();

    if (json?.data?.metafieldsSet?.userErrors?.length) {
      console.error("Metafield save errors:", json.data.metafieldsSet.userErrors);
      return null;
    }

    return json.data?.metafieldsSet?.metafields?.[0] || null;
  } catch (err) {
    console.warn("saveShopMetafield error:", err?.message || err);
    return null;
  }
}




