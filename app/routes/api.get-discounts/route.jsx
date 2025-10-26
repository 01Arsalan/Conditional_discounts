import { json } from "@remix-run/node";
import { useFetcher } from "@remix-run/react";

export async function action({ request }) {
  return json(
    { not: "coffee" },
    {
      status: 418,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

export default function getDiscounts() {
  const fetcher = useFetcher();

  return (
    <div>
      <h1>Get Discount</h1>
      <p>This route is for fetching discounts.</p>
      <button
        onClick={() => {
          fetcher.load("/api/get-discounts", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ action: "fetch-discounts" }),
          });
        }}
      >
        Fetch Discounts
      </button>
      {fetcher.data && (
        <div>
          <h2>Discounts:</h2>
          <pre>{JSON.stringify(fetcher.data, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
