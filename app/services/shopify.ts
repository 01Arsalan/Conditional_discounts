import { BUNDLE_HANDLE_PREFIX } from "../constants/discounts";

let _publicationIdCache: string | null = null;

async function getPublications(
  admin: Record<string, unknown>,
  first = 20
): Promise<Record<string, unknown>[]> {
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
    const res = await (admin as { graphql: Function }).graphql(q, {
      variables: { first },
    });
    const json = await res.json();
    return (json?.data?.publications?.edges || []).map(
      (e: Record<string, unknown>) => e.node
    );
  } catch {
    return [];
  }
}

async function getOnlineStorePublicationId(
  admin: Record<string, unknown>
): Promise<string | null> {
  if (_publicationIdCache) return _publicationIdCache;

  const pubs = await getPublications(admin, 20);
  if (!pubs || !pubs.length) return null;

  const match =
    pubs.find(
      (p) => p.name && /online\s*store/i.test(p.name as string)
    ) ||
    pubs.find(
      (p) =>
        ((p.catalog as Record<string, unknown>)?.title as string || "")
          .toLowerCase()
          .includes("online")
    ) ||
    pubs.find((p) => p.name && /online/i.test(p.name as string)) ||
    pubs[0];

  if (match) {
    _publicationIdCache = match.id as string;
    return match.id as string;
  }
  return null;
}

async function publishToOnlineStore(
  admin: Record<string, unknown>,
  productGid: string
): Promise<{ ok: boolean; reason?: string }> {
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
    const res = await (admin as { graphql: Function }).graphql(
      toCurrentMutation,
      { variables: { id: productGid } }
    );
    const json = await res.json();
    const payload = json?.data?.publishablePublishToCurrentChannel;
    const errs = payload?.userErrors || [];
    if (!errs.length && payload) return { ok: true };

    if (errs.length) {
      const noAppPub = errs.some(
        (e: Record<string, unknown>) =>
          /doesn't have a publication for this shop/i.test(
            e.message as string
          )
      );
      if (!noAppPub)
        return { ok: false, reason: "userErrors" };
    }
  } catch {
    // fallback to explicit publish
  }

  try {
    const publicationId = await getOnlineStorePublicationId(admin);
    if (!publicationId) {
      return { ok: false, reason: "no-publications-found" };
    }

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

    const vars = { id: productGid, input: [{ publicationId }] };
    const publishRes = await (
      admin as { graphql: Function }
    ).graphql(publishMutation, { variables: vars });
    const publishData = await publishRes.json();

    const payload = publishData?.data?.publishablePublish;
    const pErrs = payload?.userErrors || [];
    if (pErrs.length) {
      return { ok: false, reason: "userErrors" };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "exception" };
  }
}

function getVariantIdFromProduct(
  product: Record<string, unknown>
): string | null {
  return (
    (product.variants as Record<string, unknown>)?.edges?.[0]?.node
      ?.id || null
  );
}

export async function createOrUpdateBundleProduct(
  admin: Record<string, unknown>,
  title: string,
  bundleProductIndex: string | number
): Promise<{
  productId: string;
  variantId: string | null;
  title: string;
  handle: string;
} | null> {
  const handle = `${BUNDLE_HANDLE_PREFIX}${bundleProductIndex}`;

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
    const checkResponse = await (
      admin as { graphql: Function }
    ).graphql(checkQuery, { variables: { handle } });
    const checkData = await checkResponse.json();

    if (checkData.data?.productByHandle) {
      const existing = checkData.data.productByHandle;

      if (existing.title !== title) {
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
        const response = await (
          admin as { graphql: Function }
        ).graphql(mutation, { variables });
        const data = await response.json();

        if (
          data.data?.productUpdate?.userErrors?.length
        ) {
          return null;
        }

        const product = data.data.productUpdate.product;
        firePublish(admin, product.id);

        const firstVariantId = getVariantIdFromProduct(product);
        return {
          productId: product.id,
          variantId: firstVariantId,
          title: product.title,
          handle: product.handle,
        };
      }

      firePublish(admin, existing.id);
      const firstVariantId = getVariantIdFromProduct(existing);
      return {
        productId: existing.id,
        variantId: firstVariantId,
        title: existing.title,
        handle: existing.handle,
      };
    }
  } catch {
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
    const createResponse = await (
      admin as { graphql: Function }
    ).graphql(createMutation, { variables });
    const createData = await createResponse.json();

    if (
      createData.data?.productCreate?.userErrors?.length
    ) {
      return null;
    }

    const product = createData.data.productCreate.product;
    firePublish(admin, product.id);

    const firstVariantId = getVariantIdFromProduct(product);
    return {
      productId: product.id,
      variantId: firstVariantId,
      title: product.title,
      handle: product.handle,
    };
  } catch {
    return null;
  }
}

export async function deleteBundleProduct(
  admin: Record<string, unknown>,
  productId: string
): Promise<Record<string, unknown> | null> {
  if (!productId) return null;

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
    const response = await (
      admin as { graphql: Function }
    ).graphql(mutation, { variables });
    const data = await response.json();

    if (data.data?.productDelete?.userErrors?.length) {
      return null;
    }

    return data.data?.productDelete || null;
  } catch {
    return null;
  }
}

function firePublish(
  admin: Record<string, unknown>,
  productId: string
): void {
  (async () => {
    try {
      const pubRes = await publishToOnlineStore(
        admin,
        productId
      );
      if (!pubRes.ok) {
        console.warn(
          "Publish warning:",
          pubRes.reason
        );
      }
    } catch {
      console.warn("Publish attempt threw");
    }
  })();
}

export async function getCartTransformId(
  admin: Record<string, unknown>
): Promise<string | null> {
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

  const res = await (admin as { graphql: Function }).graphql(query);
  const json = await res.json();
  return (
    json.data?.cartTransforms?.edges?.[0]?.node?.id || null
  );
}

export async function createCartTransform(
  admin: Record<string, unknown>,
  functionId: string
): Promise<Record<string, unknown>> {
  const response = await (
    admin as { graphql: Function }
  ).graphql(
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
        functionId,
        blockOnFailure: true,
      },
    }
  );

  return response.json();
}
