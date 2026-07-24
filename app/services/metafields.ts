async function getShopId(
  admin: Record<string, unknown>
): Promise<string | null> {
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
    const res = await (admin as { graphql: Function }).graphql(q);
    const json = await res.json();
    return json?.data?.shop?.id || null;
  } catch {
    return null;
  }
}

export async function saveCartTransformMetafield(
  admin: Record<string, unknown>,
  cartTransformId: string,
  rules: unknown
): Promise<void> {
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
        type: "json",
      },
    ],
  };

  const res = await (admin as { graphql: Function }).graphql(mutation, {
    variables,
  });
  const json = await res.json();

  if (json.data?.metafieldsSet?.userErrors?.length) {
    throw new Error(
      "Metafield save error: " +
        json.data.metafieldsSet.userErrors[0].message
    );
  }
}

export async function saveShopMetafield(
  admin: Record<string, unknown>,
  namespace: string,
  key: string,
  value: unknown,
  type = "json"
): Promise<Record<string, unknown> | null> {
  try {
    const shopId = await getShopId(admin);
    if (!shopId) {
      return null;
    }

    let metafieldValue: string;
    if (type === "json") {
      try {
        metafieldValue = JSON.stringify(value);
      } catch {
        metafieldValue = JSON.stringify({});
      }
    } else {
      metafieldValue =
        typeof value === "string"
          ? value
          : String(value ?? "");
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
          ownerId: shopId,
          namespace,
          key,
          type,
          value: type === "json" ? metafieldValue : metafieldValue,
        },
      ],
    };

    const res = await (admin as { graphql: Function }).graphql(mutation, {
      variables,
    });
    const json = await res.json();

    if (json?.data?.metafieldsSet?.userErrors?.length) {
      return null;
    }

    return json.data?.metafieldsSet?.metafields?.[0] || null;
  } catch {
    return null;
  }
}
