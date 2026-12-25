# Waga Quote

**DevFest Addis 2026 Hackathon · Challenge 04: AI Products and Business Agents**  
Build: 24–25 December 2026 · Status: **Live & deployed**

- **Live Web App:** [https://wagaquote.vercel.app](https://wagaquote.vercel.app)
- **Live API Health / Catalog:** [https://waga-quote.onrender.com/shops](https://waga-quote.onrender.com/shops)
- **Repository:** [https://github.com/biniambeza/waga-quote](https://github.com/biniambeza/waga-quote)
- **Technical Docs:** [docs/README.md](docs/README.md)

---

## 1. Summary

Waga Quote is a web app with an AI agent for **Ethiopian construction material shops**. A customer requests materials in **Amharic, English, mixed language, or voice**, and gets an instant, itemized price quote from real shop price lists—with zero sign-up.

**Core design rule:** The AI **only reads and extracts** items, quantities, and units. Deterministic backend code **does all price matching, unit checking, and math**.

---

## 2. 30-Second Judge Test Guide

*(No setup required. Note: the free Render backend may take ~10–20s to wake on the very first request; opening `/shops` once wakes it immediately.)*

1. **Customer Quote Flow (no sign-up):** Open [`/chat`](https://wagaquote.vercel.app/chat) in **Build Quote** mode and try:
   - **English:** `20 50kg bag Dangote cement and 10 bars 12mm rebar` → broadcasts ranked quotes across all 10 sample demo shops with downloadable PDF/Word/Excel sheets, and lets you pick any shop to generate a verified single-shop quote card.
   - **Amharic:** `15 ጆንያ 50 ኪ.ግ ደርባ ሲሚንቶ` → recognizes `ጆንያ` as a `50 kg bag` and quotes Derba Cement accurately without confusing it with a quintal.
   - **Single-shop verified quote:** Click **`Quote & Order →`** on any broadcast shop row (or switch to **`Ask & Compare`** → click **`Quote this shop`**) to inspect line items, unit prices, `Price updated` date per item, subtotal, and `Delivery fee: Unknown (Owner confirms)` when unset.
   - **Unit mismatch & discount guardrails:** On a single-shop quote, `5 quintal Dangote cement` refuses to misprice 50 kg bags as quintals and asks for clarification in English & Amharic; `10% discount please` escalates to the shop owner (`NEEDS_OWNER`) instead of inventing a discount.
2. **Order & Tracking:** On the single-shop quote card, click **`Confirm Order`**, choose **Shop Pickup** or **Delivery**, submit to get a `WQ-XXXXXX` reference code, and click **`Track status →`** (`/order?code=...`).
3. **Shop Owner Dashboard:** Open [`/login`](https://wagaquote.vercel.app/login) and sign in with the demo owner account:
   - **Email:** `owner@addisbuild.local`
   - **Password:** `ChangeMeOwner123!`
   - On [`/dashboard`](https://wagaquote.vercel.app/dashboard):
     - **`Orders`** tab: confirm or reject pending orders (with a required rejection reason) and answer escalated quotes (`NEEDS_OWNER`).
     - **`Quotes`** tab: reply to broadcast quotes by email.
     - **`Products & Stock`** tab: update a product price (refreshes `priceUpdatedAt`) or test bulk Excel price-list import.
   - Confirm the order status updates immediately on `/order?code=WQ-XXXXXX`.

---

## 3. Problem

Construction material shops prepare quotes by hand. Staff read messages, look up unit prices, calculate totals, and reply when free—costing staff time, causing arithmetic errors, and losing impatient buyers.

| Today, by hand | With Waga Quote |
|---|---|
| Staff reads Amharic/English/voice message | AI extracts structured items, quantities & units |
| Staff looks up each unit price | Backend matches real shop catalog in Neon PostgreSQL |
| Staff adds up the total manually | Deterministic TypeScript calculates every total |
| Replies hours later when free | Instant quote with `Price updated` date & 48h validity |

---

## 4. What Works Today

- **Multi-shop AI Quoting (`/chat`):** Text and voice requests in Amharic, English, or mixed language; **Build Quote** broadcasts across 10 sample demo shops with PDF/Word/Excel exports, **Ask & Compare** renders the supplier map (`SuppliersMap`), and **`Quote & Order →`** / **`Quote this shop`** opens a verified single-shop quote card.
- **Deterministic Pricing & Guardrails:** Strict unit-family compatibility (`50 kg bag` / `ከረጢት` / `ጆንያ` ≠ `quintal` / `ኩንታል`), `null` delivery fee shown as `Unknown` (never `0`), `priceUpdatedAt` on every item, 48-hour `validUntil`, and automatic owner escalation for unknown items or discount requests.
- **Order Confirmation & Tracking (`/order`):** Guest checkout (`Confirm Order` on any single-shop `READY` quote) for Pickup or Delivery, unique `WQ-XXXXXX` reference code, and `/order?code=...` auto-lookup showing `PENDING`, `CONFIRMED`, or `REJECTED` (with reason).
- **Shop Owner Portal (`/login` → `/dashboard`):** JWT + RBAC (`USER`, `SHOP_OWNER`, `ADMIN`), **`Orders`** tab (confirm/reject with required reason + answer `NEEDS_OWNER` escalations), **`Quotes`** tab (email replies), **`Products & Stock`** tab (CRUD + bulk `.xlsx` import), analytics dashboard, and Cloudinary image uploads.
- **Subscription Plans & Checkout (`/plans`, `/checkout`):** Live **Chapa API v2 Test Mode** (`api.chapa.global/v2`) hosted checkout redirect, verification (`SUCCESS`), and webhook handling—with clearly labeled **Test Mode** badges (no real charges) and optional `ALLOW_SANDBOX_PAYMENTS=true` fallback.
- **Email Delivery (OTP, Credentials & Quote Replies):** **Brevo HTTPS API** (port `443`, works on Render Free Tier to any email address), with Gmail SMTP (local dev) and Resend HTTPS fallbacks.

---

## 5. Tech Stack

- **Frontend:** Next.js 16 (App Router, Turbopack, TypeScript), Tailwind CSS, `xlsx` bulk import
- **Backend:** NestJS 12 (TypeScript, ESM), Prisma 7 (`@prisma/adapter-pg`), Vitest (32 passing unit tests)
- **AI / NLU:** Google Gemini API (`@google/genai`, `gemini-3.5-flash-lite`) with automatic OpenRouter fallback (`gemma-4-31b-it:free` → `gemma-4-26b-a4b-it:free` → `openrouter/free`)
- **Database:** Neon PostgreSQL (`eu-central-1`)
- **Media, Email & Payments:** Cloudinary (product/shop images), Brevo HTTPS API (email OTP, credentials & quote replies; Gmail SMTP/Resend fallback), Chapa API v2 Test Mode (hosted checkout & verification)
- **Hosting:** Vercel (`Frontend/`) and Render (`Backend/`)

---

## 6. Architecture & Key Design Choice

```mermaid
flowchart TD
    A[Customer: /chat text or voice] --> B[NestJS API on Render]
    B --> C[Gemini 3.5 Flash Lite]
    C -->|Structured JSON items only| D[QuoteCalculator code]
    D -->|Match real catalog & units| E[(Neon PostgreSQL)]
    D -- Vague / unit mismatch --> F[Ask customer EN/AM]
    F --> A
    D -- Unknown item or discount --> G[Escalate to shop owner]
    D -- Clear --> H[Quote with priceUpdatedAt & 48h validity]
    H --> I[Confirm Order: WQ-XXXXXX]
    I --> J[Owner /dashboard approves or rejects]
    J --> K[Customer tracks live on /order]
```

**Design choice (and what we rejected):** We **rejected** letting the LLM write the final price quote or compute totals, because LLMs can hallucinate prices, silently convert units, or miscalculate sums. Separating AI extraction from deterministic code keeps every quote auditable and honest.

---

## 7. Effective Use of AI — Mistakes We Caught & Fixed

1. **Block-wall BOM override caught in QA (`#20` & `#19`):**  
   During our 21-prompt QA run on `"20m x 3m block wall 15cm"`, our deterministic BOM calculated `788 blocks + 15 bags cement + 2 m³ sand`, but the LLM replied `"60 sqm × 12.5 = 300 blocks"` and passed `300` into `projectEstimate` (dropping the mortar). On `"estimate 10m x 8m x 0.15m concrete slab"`, the LLM also appended the canned `OFF_TOPIC` refusal beneath a valid BOM card.  
   *Fix:* Short-circuited `askShopAssistant` to return `calculateEngineeringBom()` results directly whenever dimensions match—zero LLM math, zero appended refusals, and faster responses.
2. **Amharic `ጆንያ` (`jonya`) unit mismatch:**  
   During live testing of `"15 ጆንያ 50 ኪ.ግ ደርባ ሲሚንቶ"`, the AI asked an unnecessary clarification because it didn't know `ጆንያ` means `bag` (`ከረጢት`), and our `detectUnitFamily()` regex also lacked `ጆንያ`.  
   *Fix:* Added `ጆንያ / jonya / ከረጢት = 50 kg bag` (distinct from `ኩንታል / quintal`) to both `GeminiService` and `quote-calculator.ts` with a unit test, and verified `HTTP 201` quoting against live sample shop catalogs.
3. **Broken clarification follow-ups (`"yes"` treated as a new request):**  
   When a customer replied `"yes"` to a `NEEDS_CLARIFICATION` prompt, the AI-generated frontend sent `"yes"` as a standalone request and replied *"I could not find any construction materials in that message."*  
   *Fix:* Updated `sendTextQuote` in `QuoteChatbot.tsx` to detect a pending `NEEDS_CLARIFICATION` turn and automatically route the reply with the original `rawRequest`, `shopSlug`, and `clarifications: [reply]` via `requestSingleShopQuote`.
4. **Deprecated Gemini model & React lint bug:**  
   The scaffolded code targeted `gemini-2.5-flash` (which returned `404` on new Google AI Studio keys) and placed synchronous `setState` calls inside `useEffect` in `OwnerDashboard.tsx` and `OrderLookup.tsx`.  
   *Fix:* Switched to `gemini-3.5-flash-lite` (verified live) and wrapped effect state updates in `queueMicrotask` with cancellation guards.

---

## 8. Constraints & How We Solved Them

- **Constraint 1 — Chapa v1 → v2 key mismatch:** Our Chapa test key (`CHAPA_TEST_PRIV_...`) failed with `401` on legacy `api.chapa.co/v1/transaction/initialize` because new Chapa test keys use **API v2** (`api.chapa.global/v2`, integer santim amounts, 20-char `merchant_reference` max, uppercase `SUCCESS`).  
  *Solution:* Added dual v1/v2 support in `Backend/src/payments/payments.service.ts` with 18-char `WQ-<base36>-<hex>` references, verified live end-to-end against `checkout.chapa.global/test/...` (plus an opt-in `ALLOW_SANDBOX_PAYMENTS=true` fallback).
- **Constraint 2 — Render Free Tier blocks outbound SMTP (`25`/`465`/`587`):** Gmail SMTP worked locally but hung indefinitely on Render Free Tier during `/register`, and Resend's default `onboarding@resend.dev` sender restricts recipients to the account owner.  
  *Solution:* Added `5s` SMTP timeouts + wired the **Brevo HTTPS API** (port `443`, free 300 emails/day to any email address) in `Backend/src/mail/mail.service.ts`, verified live on Render.

---

## 9. Commercial Potential

- **Buyer:** Construction material shops and hardware depots in Ethiopia that quote repeatedly via phone/Telegram.
- **Route to market:** Walk into shops in Merkato / Megenagna / CMC with their own price list loaded, run a 60-second quote live on their phone, and offer a free starter tier.
- **Cost of quoting by hand:** `requests/day × minutes/quote × staff wage/minute` (e.g., 40 quotes/day × 5 min = 3.3 staff hours/day).
- **Pricing model:** Freemium starter tier + monthly shop subscription (see `/plans`).
- **Running costs:** Gemini Flash Lite API usage + Neon PostgreSQL + Vercel/Render hosting (free/low-cost tiers at early scale).

---

## 10. Data, Privacy & Hackathon Rules

- **Public / sample data only:** The 10 clean sample demo shops and product catalogs are synthetic Ethiopian construction material price lists (no private groups, logins, personal emails, or leaked data).
- **No personal details collected:** Customers request quotes and order in guest mode with **no phone numbers** required.
- **Secrets stay server-side:** API keys (`DATABASE_URL`, `GEMINI_API_KEY`, `JWT_SECRET`, `BREVO_API_KEY`, `RESEND_API_KEY`, `CHAPA_SECRET_KEY`, `CLOUDINARY_*`) live only in environment variables and are gitignored.
- **No real payments taken:** Chapa runs strictly in test/sandbox mode.

---

## 11. Local Development

### Backend (`http://localhost:3001`)
```bash
cd Backend
npm install
cp .env.example .env   # fill in DATABASE_URL, GEMINI_API_KEY, JWT_SECRET
npm run db:generate
npm run db:push
npm run db:seed
npm run start:dev
```
Run unit tests: `npm test` (32/32 passing).

### Frontend (`http://localhost:3000`)
```bash
cd Frontend
npm install
cp .env.example .env.local   # set NEXT_PUBLIC_API_URL=http://localhost:3001
npm run dev
```

---

## 12. More Documentation

- [docs/README.md](docs/README.md) — Documentation index
- [docs/submission-one-pager.md](docs/submission-one-pager.md) — Ready-to-submit one-page hackathon description
- [docs/architecture.md](docs/architecture.md) — System architecture
- [docs/api-reference.md](docs/api-reference.md) — REST API reference
- [docs/features.md](docs/features.md) — Full feature breakdown
- [docs/setup-and-run.md](docs/setup-and-run.md) — Detailed setup guide
