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

    const variables = {
      metafields: [
        {
          ownerId: shopId, // must be a global id like "gid://shopify/Shop/123"
          namespace,
          key,
          type,
          value: metafieldValue,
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




