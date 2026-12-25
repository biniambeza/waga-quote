# API Reference

Base URL (local): `http://localhost:3001`

## Auth (`/auth`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Register a user account and send 6-digit OTP |
| `POST` | `/auth/register-shop` | Public | Register owner + initial shop (used by onboarding flows) |
| `POST` | `/auth/verify-email` | Public | Verify email OTP and return JWT |
| `POST` | `/auth/resend-otp` | Public | Resend verification OTP with cooldown |
| `POST` | `/auth/login` | Public | Email/password login, returns JWT |
| `POST` | `/auth/shop-login` | **JWT** | Unlock a shop dashboard (enforces `ownerId === actor.id`) |
| `POST` | `/auth/upgrade-to-shop` | **JWT** | Create a shop (or additional branch) under current user |
| `GET` | `/auth/me` | **JWT** | Fetch current authenticated user |
| `PATCH` | `/auth/me` | **JWT** | Update user display name |
| `PATCH` | `/auth/change-password` | **JWT** | Change owner account password |

## Quotes & AI (`/quotes`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/quotes` | Optional | Build single-shop structured quote (auto-routes search questions) |
| `POST` | `/quotes/voice` | Optional | Voice transcription + structured quote |
| `POST` | `/quotes/broadcast` | Optional | Spell-correct, detect location, and broadcast quote to matching/all shops |
| `POST` | `/quotes/broadcast/voice` | Optional | Voice transcription + spell-corrected broadcast |
| `POST` | `/quotes/from-image` | Optional | Gemini Vision BOQ/handwritten material list reader |
| `POST` | `/quotes/ask` | Optional | Multi-turn AI supplier search, compare, estimate, winner matrix |
| `POST` | `/quotes/ask/voice` | Optional | Voice input for AI assistant |
| `POST` | `/quotes/:id/reply-email` | **SHOP_OWNER / ADMIN** | Email reply to buyer's quote request |
| `PATCH` | `/quotes/:id/answer` | **SHOP_OWNER / ADMIN** | Answer a `NEEDS_OWNER` escalated quote |
| `GET` | `/quotes/my` | **JWT** | List signed-in user's saved quotes |
| `GET` | `/quotes/:id` | Public | Fetch single quote by ID |

## Orders (`/orders`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/orders` | Public (guest) | Confirm a `READY` single-shop quote (`PICKUP`/`DELIVERY`) and generate `WQ-XXXXXX` |
| `GET` | `/orders/:referenceCode` | Public (guest) | Look up live order status (`PENDING` / `CONFIRMED` / `REJECTED`) |
| `PATCH` | `/orders/:id/decision` | **SHOP_OWNER / ADMIN** | Confirm or reject an order (`rejectionReason` required when rejecting) |

## Shops (`/shops`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/shops` | Public | List public shops with product counts |
| `GET` | `/shops/:slug` | Public | Fetch public shop with catalog |
| `GET` | `/shops/me/dashboard?shopId=` | **SHOP_OWNER / ADMIN** | Dashboard stats, products, quotes, subscription |
| `GET` | `/shops/me/pricing-advisor?shopId=` | **SHOP_OWNER / ADMIN** | Anonymous market price & restock advisor |
| `PATCH` | `/shops/me` | **SHOP_OWNER / ADMIN** | Update shop profile, map pin, branding, delivery fee |
| `PATCH` | `/shops/me/credentials` | **SHOP_OWNER / ADMIN** | Update dedicated shop login password |
| `POST` | `/shops/me/products` | **SHOP_OWNER / ADMIN** | Create product |
| `POST` | `/shops/me/products/bulk` | **SHOP_OWNER / ADMIN** | Bulk import Excel/CSV product rows |
| `PATCH` | `/shops/me/products/:productId` | **SHOP_OWNER / ADMIN** | Update product or stock |
| `DELETE` | `/shops/me/products/:productId` | **SHOP_OWNER / ADMIN** | Delete product |

## Plans, Payments & Uploads

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/plans` | Public | List subscription plans with live market stats |
| `GET` | `/subscriptions/me` | **JWT** | Active shop subscription & usage |
| `POST` | `/subscriptions/select` | **JWT** | Switch plan (`ACTIVE` for Starter, `PENDING_PAYMENT` for paid) |
| `POST` | `/payments/chapa/initialize` | Public | Initialize Chapa checkout session |
| `GET` | `/payments/:txRef` | Public | Get payment invoice summary (`mode`, `isTestMode`) |
| `GET` | `/payments/chapa/verify/:txRef` | Public | Verify Chapa v2/v1 payment & activate subscription |
| `POST` | `/payments/chapa/webhook` | Public (signature) | Chapa webhook callback (`tx_ref` / `merchant_reference`) |
| `POST` | `/payments/chapa/confirm-sandbox/:txRef` | Public | Sandbox only (blocked when `CHAPA_SECRET_KEY` is set; requires `ALLOW_SANDBOX_PAYMENTS=true` in production) |
| `POST` | `/uploads/image` | **JWT** | Upload image to Cloudinary |
