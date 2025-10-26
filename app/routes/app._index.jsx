import { Page, Layout, Card, BlockStack, Text, Button } from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { Link } from "@remix-run/react";

const styles = {
  heroContainer: {
    display: "flex",
    gap: "1rem",
    maxWidth: "1024px",
    alignItems: "stretch",
    justifyContent: "space-between",
    margin: "0 auto",
  },
  leftColumn: { flex: 3, display: "flex" },
  card: { flex: 1, display: "flex", flexDirection: "column" },
  plansContainer: {
    backgroundColor: "#f9fafb",
    padding: "1rem",
    borderRadius: "0.5rem",
    display: "flex",
    gap: "1rem",
    flexWrap: "wrap",
  },
  planCard: { flex: 1, minWidth: 0 },
  planTitle: { fontSize: "1.25rem", fontWeight: 600, marginBottom: "0.5rem" },
  planPrice: { fontSize: "1rem", fontWeight: 500 },
  featureList: { listStyle: "none", padding: 0, marginTop: "1rem" },
  featureItem: (isIncluded) => ({
    display: "flex",
    alignItems: "center",
    marginBottom: "0.5rem",
    color: isIncluded ? "#000" : "#6b7280",
    textDecoration: isIncluded ? "none" : "line-through",
  }),
  video: {
    flex: 1,
    width: "100%",
    height: "14rem",
    borderRadius: "8px",
    objectFit: "cover",
  },
  bottomSection: { maxWidth: "1024px", margin: "0 auto" },
  supportLink: { color: "#007ace", textDecoration: "underline" },
};

const PLANS = [
  {
    name: "Basic Plan",
    price: "$6.99 / month",
    features: [
      { label: "5 Discount setup", included: true },
      { label: "Priority email support", included: true },
      { label: "Advanced logic builder", included: true },
      { label: "Unlimited discount setups", included: false },
      { label: "Page Specific Discounts", included: false },
    ],
  },
  {
    name: "Pro Plan",
    price: "$9.99 / month",
    features: [
      { label: "5 Discount setup", included: true },
      { label: "Priority email support", included: true },
      { label: "Advanced logic builder", included: true },
      { label: "Unlimited discount setups", included: true },
      { label: "Page Specific Discounts", included: true },
    ],
  },
];

const SUPPORT_EMAIL = "support@conditionaldiscounts.com";
const DEV_EMAIL = "arsalanwane@gmail.com";

export default function Index() {
  return (
    <Page fullWidth>
      <TitleBar title="Conditional Discounts" />

      <Layout>
        {/* Hero section */}
        <Layout.Section>
          <div style={styles.heroContainer}>
            {/* Left column */}
            <div style={styles.leftColumn}>
              <Card sectioned style={styles.card}>
                <BlockStack gap="500">
                  <Text as="h2" variant="headingLg">
                    What we do
                  </Text>
                  <Text as="p" variant="bodyMd">
                    If you want to enforce a discount with specific conditions — so that it only applies when those conditions are met — we can set that up for you.
                  </Text>
                  <Text as="p" variant="bodyMd">
                    Need a discount to only apply on a particular page (e.g. a bundle page), and nowhere else? We can do that too.
                  </Text>
                  <Text as="p" variant="bodyMd">
                    Let’s get started with more control over how discounts are applied to your store.
                  </Text>
                  <Link to="/app/setup" style={{ textDecoration: "none" }}>
                    <Button primary>
                      Get Started
                    </Button>
                  </Link>
                </BlockStack>
              </Card>
            </div>

            {/* Right column: Plans */}
            <div style={styles.plansContainer}>
              {PLANS.map((plan) => (
                <Card sectioned style={styles.planCard} key={plan.name}>
                  <h2 style={styles.planTitle}>{plan.name}</h2>
                  <p style={styles.planPrice}>{plan.price}</p>
                  <ul style={styles.featureList}>
                    {plan.features.map((feature, idx) => (
                      <li key={feature.label} style={styles.featureItem(feature.included)}>
                        {feature.included ? (
                          <svg viewBox="0 0 24 24" width="16" height="16" style={{ marginRight: "0.5rem" }} fill="green" aria-label="Included">
                            <path d="M20.285 6.709l-11.285 11.291-5.285-5.291 1.419-1.419 3.866 3.874 9.866-9.874z" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" width="16" height="16" style={{ marginRight: "0.5rem" }} fill="red" aria-label="Not included">
                            <path d="M18.364 5.636L12 12l-6.364-6.364-1.414 1.414L10.586 13.414l-6.364 6.364 1.414 1.414L12 14.828l6.364 6.364 1.414-1.414-6.364-6.364 6.364-6.364z" />
                          </svg>
                        )}
                        {feature.label}
                      </li>
                    ))}
                  </ul>
                </Card>
              ))}
            </div>
          </div>
        </Layout.Section>

        {/* Bottom sections */}
        <Layout.Section>
          <div style={styles.bottomSection}>
            <Layout>
              <Layout.Section style={{ width: "100%" }}>
                <div style={{ flex: 2, display: "flex", width: "100%", gap: "1rem" }}>
                  {[1, 2].map((_, idx) => (
                    <Card sectioned style={{ flex: 1, padding: 0, display: "flex", width: "100%" }} key={idx}>
                      <video
                        style={styles.video}
                        controls
                        poster="https://via.placeholder.com/600x400?text=App+Demo"
                        aria-label="App demo video"
                      >
                        <source src="https://www.w3schools.com/html/mov_bbb.mp4" type="video/mp4" />
                        Your browser does not support the video tag.
                      </video>
                    </Card>
                  ))}
                </div>
              </Layout.Section>
              <Layout.Section variant="oneThird">
                <Card title="Support" sectioned>
                  <p>
                    Having a hard time setting things up?
                    <br /> Don’t worry, we’re here to help.
                  </p>
                  <p style={{ marginTop: "0.5rem" }}>
                    Facing any issues? <br /> Let’s resolve them together.
                    <br />
                    <br />
                    Reach out to us at{" "}
                    <a href={`mailto:${SUPPORT_EMAIL}`} style={styles.supportLink}>
                      {SUPPORT_EMAIL}
                    </a>
                  </p>
                  <p style={{ marginTop: "1.2rem" }}>
                    Need custom integration? Reach out to our Developer at
                    <br />
                    <a href={`mailto:${DEV_EMAIL}`} style={styles.supportLink}>
                      {DEV_EMAIL}
                    </a>
                  </p>
                </Card>
              </Layout.Section>
            </Layout>
          </div>
        </Layout.Section>
      </Layout>
    </Page>
  );
}