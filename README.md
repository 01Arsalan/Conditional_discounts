# Conditional Discounts

A Shopify app that enables merchants to create sophisticated discount rules with conditions, product bundling, page-based pricing, and gift promotions.

## Features

- **Conditional Discount Rules** — Apply discounts only when specific product and quantity conditions are satisfied
- **Page-Based Discounts** — Restrict discounts to specific source pages using Shopify attribute-based targeting
- **Product Bundling** — Create bundle wrapper products with automatic discount application via cart transform functions
- **Buy One Get One / Free Product Offers** — Configure gift products that are automatically managed in the cart
- **Multi-Discount Priority Engine** — Up to 5 discount slots with priority-based conflict resolution
- **Quantity-Limited Discounts** — Limit discount application to required quantities only
- **Merchant-Friendly UI** — Built with Shopify Polaris design system

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | [Remix](https://remix.run) v2 (React 18) |
| Shopify | App Remix, App Bridge, Polaris |
| Database | Prisma + SQLite (pluggable) |
| Cart Transform | Shopify Functions (cart transform) |
| Theme Extension | Liquid + vanilla JS (gift product logic) |
| Build | Vite, TypeScript |
| Styling | Tailwind CSS + Polaris |

## Project Structure

```
├── app/
│   ├── components/          # Reusable React components
│   │   ├── DiscountSelectors.jsx
│   │   ├── DiscountSetup.jsx
│   │   ├── ProductSelector.jsx
│   │   └── toggler.jsx
│   ├── constants/           # App-wide constants
│   │   └── discounts.ts
│   ├── helpers/             # Pure utility functions
│   │   └── discount.ts
│   ├── services/            # Business logic & API wrappers
│   │   ├── discounts.ts     # Discount CRUD operations
│   │   ├── metafields.ts    # Shopify metafield management
│   │   ├── products.ts      # Product fetching from Shopify API
│   │   └── shopify.ts       # Bundle product create/delete/publish
│   ├── types/               # TypeScript type definitions
│   │   └── discount.ts
│   ├── routes/              # Remix route files
│   │   ├── _index/          # Login/landing page
│   │   ├── app.jsx          # App shell with navigation
│   │   ├── app._index.jsx   # Home/landing page
│   │   ├── app.setup.jsx    # Discount rule management
│   │   ├── app.conditional_discount_setup.jsx  # Advanced discount config
│   │   ├── auth.$.jsx       # Auth callback
│   │   ├── auth.login/      # Login page
│   │   └── webhooks.*.jsx   # Shopify webhook handlers
│   ├── shopify.server.js    # Shopify app configuration
│   ├── db.server.js         # Prisma client singleton
│   └── root.jsx             # App root with HTML shell
├── extensions/
│   ├── cart-conditional-transformer/  # Cart transform function
│   └── cd-gift/                      # Theme app extension for gifts
├── prisma/
│   └── schema.prisma        # Database schema
└── shopify.app.toml         # Shopify app configuration
```

## Setup

### Prerequisites

- Node.js >= 18.20
- Shopify Partner account
- Shopify development store

### Installation

```bash
npm install
```

### Environment Variables

Create a `.env` file (or let the Shopify CLI manage them):

```
SHOPIFY_API_KEY=your_api_key
SHOPIFY_API_SECRET=your_api_secret
SCOPES=read_products,write_products,write_discounts,read_cart_transforms,write_cart_transforms
SHOPIFY_APP_URL=https://your-tunnel.ngrok.io
```

### Shopify App Setup

```bash
# Link to your Shopify app
npm run config:link

# Start development (tunnel + dev server)
npm run dev
```

### Database Setup

```bash
npm run setup
# Runs: prisma generate && prisma migrate deploy
```

### Build

```bash
npm run build
```

### Deploy

```bash
npm run deploy
```

## Architecture

### Discount Flow

1. Merchant configures discount rules (products, percentages, conditions) in the Polaris-based UI
2. Rules are persisted to SQLite via Prisma (DiscountSet → Discount model)
3. On save, rules are synced to Shopify metafields on the cart transform function
4. The cart transform function reads metafield values and applies discounts at checkout
5. The theme extension (cd-gift) manages gift product add/remove based on condition evaluation in the storefront

### Key Components

- **Cart Transform Function** — A Shopify Function (`cart_transform_run.js`) that evaluates discount conditions, applies price adjustments, handles product bundling, and manages gift product pricing. Supports partial consumption of cart line quantities across multiple discount levels.

- **Gift Product Extension** — A theme app extension that monitors cart changes and automatically adds/removes gift products based on whether discount conditions are met.

- **Bundle Product Management** — Creates Shopify products to serve as bundle wrappers, publishes them to the online store, and manages their lifecycle through the Admin GraphQL API.

## Refactoring Summary

### Improvements

- **Removed duplicate code**: Consolidated `createProduct`/`deleteProduct`/`publishToOnlineStore` logic (was duplicated across `serverHelper.js` and `CreateDeleteProduct.js`), merged metafield helpers, consolidated `emptyDiscount` and `getCartTransformId` definitions
- **Removed dead code**: Deleted `app.backup.jsx` (894 lines of commented-out code), `api.get-discounts` (non-functional route), `ResourceList.jsx` (unused component), `helper.js`, `boilerplate.js`, and multiple utility files
- **Removed unused dependency**: Deleted `mongoose` from package.json (was imported but never used)
- **Service layer extraction**: Created dedicated service modules (`discounts.ts`, `products.ts`, `metafields.ts`, `shopify.ts`) with clear responsibilities
- **Type system**: Added comprehensive TypeScript type definitions (`app/types/discount.ts`)
- **Constants**: Extracted magic values (API versions, slot counts, function IDs) into `app/constants/discounts.ts`
- **Helper functions**: Extracted reusable logic into `app/helpers/discount.ts`
- **Cleaner components**: Refactored `DiscountSetup.jsx` and `ProductSelector.jsx` with extracted state update helpers, removed deeply nested inline callbacks
- **Error handling**: Standardized error responses across routes
- **Console.log removal**: Cleaned up debug logging in production code
- **Cleaner UI**: Removed placeholders and Shopify template content from landing pages
- **Build**: Zero build errors, zero ESLint errors, zero TypeScript errors

### Deleted Files

- `app/routes/app.backup.jsx`
- `app/routes/api.get-discounts/route.jsx`
- `app/components/ResourceList.jsx`
- `app/utils/helper.js`
- `app/utils/CreateDeleteProduct.js`
- `app/utils/serverHelper.js`
- `app/utils/updateStoreGiftMetafield.js`
- `app/utils/updateConditionalDiscountMetafiled.js`
- `app/utils/boilerplate.js`
- `app/utils/getCreds.js`
- `app/utils/getProducts.js`
- `app/utils/getDiscountSet.js`
- `app/utils/dbHelpers.js`
- `extensions/cart-conditional-transformer/src/cart_transform_run.test.js`

### Created Files

- `app/types/discount.ts`
- `app/constants/discounts.ts`
- `app/helpers/discount.ts`
- `app/services/discounts.ts`
- `app/services/products.ts`
- `app/services/metafields.ts`
- `app/services/shopify.ts`

## Future Improvements

- Migrate from SQLite to PostgreSQL for production deployment
- Add comprehensive unit/integration test coverage
- Implement proper logging framework
- Add usage analytics dashboard
- Support for percentage vs. fixed-amount discounts
- Discount code generation and management
- A/B testing for discount strategies
- CI/CD pipeline with GitHub Actions
- E2E testing with Playwright
- i18n support for multi-language stores
