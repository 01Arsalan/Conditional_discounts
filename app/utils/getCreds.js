import { authenticate } from "../shopify.server.js";

export async function getCreds(request) {
  try {
    const { session, admin } = await authenticate.admin(request);

    if (!session) {
      throw new Error("No active session found");
    }

    const shop = session.shop;
    const accessToken = session.accessToken;

    return { shop, accessToken, session, admin };
  } catch (error) {
    console.error("Error in getCreds:", error);
    throw error;
  }
}
