# Architecture Overview

WagaQuote uses a split monorepo with a **NestJS 12** REST API backend and a **Next.js 16 (App Router + Turbopack)** frontend backed by **Neon PostgreSQL** via **Prisma 7**.

## System Flow

```mermaid
flowchart LR
    Buyer["Buyer (Web / Mobile)"] --> Frontend["Next.js 16 Frontend"]
    Owner["Shop Owner"] --> Frontend
    Frontend --> API["NestJS 12 Backend API"]
    API --> Gemini["Gemini API (Text, Vision, Voice)"]
    API --> DB["Neon PostgreSQL (Prisma 7)"]
    API --> Cloud["Cloudinary (Media Storage)"]
    API --> Resend["Resend (OTP & Quote Reply Emails)"]
    API --> Chapa["Chapa (Subscription Checkout)"]
```

## Core Business & Safety Invariants

1. **Zero AI Pricing Math:** Gemini extracts item names, units, quantities, locations, and corrects spelling. Server code looks up live prices from PostgreSQL and computes every subtotal, delivered total, savings metric, and market average.
2. **Strict Unit Matching:** In Ethiopia, `50 kg bag` (`ጆንያ` / `ከረጢት`) is strictly separate from `quintal (100 kg)` (`ኩንታል`).
3. **Honest Delivery Fees:** Unknown `deliveryFee` stays `null` in the DB and renders as `"Unknown (Owner confirms)"` — never `0 ETB`.
4. **Strict Shop Ownership Isolation:** Users authenticate with their email account first (`POST /auth/login`). Registering a shop happens inside the authenticated account (`/dashboard`). Unlocking any shop in `/dashboard` calls `POST /auth/shop-login` which requires both the user JWT **and** ownership verification (`shop.ownerId === actor.id`).
5. **Verified Payment Flow:** Paid subscription plans (`PRO` / `ENTERPRISE`) remain `PENDING_PAYMENT` until verified server-side via Chapa. Sandbox bypass is disabled whenever `CHAPA_SECRET_KEY` is configured.

## Repository Structure

```text
waga-quote/
├── Backend/                    # NestJS 12 + Prisma 7 + Neon PostgreSQL
│   ├── prisma/
│   │   ├── schema.prisma       # Shop, Product, Quote, Order, User, EmailOtp, Plan, Payment
│   │   └── seed.ts             # 3 plans, 10 Addis shops, 150 products (Cloudinary hosted)
│   └── src/
│       ├── gemini/             # Text, Vision (photo-to-quote), voice transcription, spell-check
│       ├── quotes/             # Quote calculator, broadcast, email replies, AI assistant
│       ├── shops/              # Catalog CRUD, bulk import, multi-shop dashboard, pricing advisor
│       ├── users/              # AuthGuard, RolesGuard, OTP, JWT, shop-login ownership lock
│       ├── subscriptions/      # Plans & real-data market ranking stats
│       ├── payments/           # Chapa initialize, verify, credential email dispatch
│       ├── uploads/            # Cloudinary signed uploads
│       ├── mail/               # Resend email delivery (OTP, credentials, quote replies)
│       ├── orders/             # Legacy order endpoints
│       └── prisma/             # PrismaService lifecycle & adapter-pg
├── Frontend/                   # Next.js 16 + React 19 + Tailwind CSS v4
│   ├── public/images/          # Architectural hero warehouse photography
│   └── src/
│       ├── app/                # /, /chat, /login, /register, /plans, /checkout, /dashboard
│       ├── components/
│       │   ├── auth/           # LoginForm, RegisterForm (user-only), OtpVerificationStep
│       │   ├── chat/           # QuoteChatbot, SuppliersMap (interactive multi-pin OSM map)
│       │   ├── checkout/       # ChapaCheckout
│       │   ├── dashboard/      # OwnerDashboard, DashboardAnalytics, PricingAdvisorCard, ShopLoginModal
│       │   ├── landing/        # HeroSection, AboutAndHowItWorks, PricingSection, FaqSection
│       │   ├── layout/         # Navbar (transparent over hero), Footer
│       │   └── plans/          # Dedicated 3-column /plans packaging page
│       └── lib/                # api.ts, auth.ts, types.ts
└── docs/                       # Project documentation
```

## Database Models (`Backend/prisma/schema.prisma`)

- **Shop** — Profile, coordinates (`latitude`, `longitude`), branding (`logoUrl`, `photoUrls`), delivery rules, dedicated `loginUsername` + hashed `loginPasswordHash`, `ownerId`.
- **Product** — English/Amharic names, SKU, aliases, unit, price, `stockQty`, `inStock`, multi-image URLs, `priceUpdatedAt`.
- **Quote** — `rawRequest`, `correctedRequest`, optional `buyerEmail`, `itemsJson`, `subtotal`, `deliveryFee`, `total`, `validUntil`, `status`, `ownerNote`.
- **SubscriptionPlan / ShopSubscription / Payment** — `STARTER` (Free), `PRO` (1,500 ETB/mo, Top 25%), `ENTERPRISE` (4,500 ETB/mo, Top 10%), Chapa `txRef` tracking & activation.
- **User / EmailOtp** — `USER`, `SHOP_OWNER`, `ADMIN` roles with scrypt password hashing, HS256 JWTs, and 6-digit email OTP verification.
