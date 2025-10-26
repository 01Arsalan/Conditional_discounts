
export async function updateAppOwnedMetafield(admin, ownerId, discountData) {
  const payload = [
    {
      ownerId,
      namespace: "$app:discount_rules",  // app-owned
      key: "rules",
      type: "json",
      value: JSON.stringify(discountData),
    }
  ];

  const mutation = `
    mutation SetAppOwnedMetafield($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        metafields { id namespace key value }
        userErrors { field message }
      }
    }
  `;

  const res = await admin.graphql(mutation, { variables: { metafields: payload } });
  console.log("metafieldsSet response:", JSON.stringify(res.body, null, 2));
}


export async function updateConditionalDiscountMetafield(admin, functionId, rules) {
  const mutation = `
    mutation appFunctionSetMetafield($functionId: ID!, $metafield: AppFunctionMetafieldInput!) {
      appFunctionSetMetafield(id: $functionId, metafield: $metafield) {
        userErrors {
          field
          message
        }
        appFunction {
          id
        }
      }
    }
  `;

  const variables = {
    functionId,
    metafield: {
      namespace: "conditional_discount",
      key: "rules",
      type: "json",
      value: JSON.stringify(rules),
    },
  };

  const response = await admin.graphql(mutation, variables);
  console.log("Metafield update response:", JSON.stringify(response, null, 2));
  return response;
}


export async function fetchAppFunctionIds(admin) {
  // In your Remix action or a dev-only route:

// 1. Run this GraphQL query via your `admin` GraphQL client:
const QUERY = `
  query GetCartTransformFunctions($apiType: String!) {
    shopifyFunctions(first: 10, apiType: $apiType) {
      edges {
        node {
          id
          title
          apiType
        }
      }
    }
  }
`;

const variables = { apiType: "CART_TRANSFORM" };

const result = await admin.graphql({
  data: { query: QUERY, variables },
});

const functions = result.body.data.shopifyFunctions.edges.map(
  ({ node }) => node
);

console.log("Cart Transform Functions:");
functions.forEach((fn) => {
  console.log(`• Title: ${fn.title}`);
  console.log(`  GID:   ${fn.id}`);
  console.log(`  Type:  ${fn.apiType}`);
});

}


export async function fetchCartTransformMetafields(admin) {
  try {
    const query = `
      query {
        cartTransforms(first: 5) {
          edges {
            node {
              id
              functionId
              metafields(first: 5) {
                edges {
                  node {
                    namespace
                    key
                    value
                    type
                  }
                }
              }
            }
          }
        }
      }
    `;

    const response = await admin.graphql(query);

    console.log("CartTransform Metafields:", JSON.stringify(response.body, null, 2));
    return response.body;
  } catch (error) {
    console.error("Error fetching CartTransform metafields:", error);
    throw error;
  }
}

