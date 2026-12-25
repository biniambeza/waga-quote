# Waga Quote — One-Page Final Submission

**DevFest Addis 2026 Hackathon · Challenge 04: AI Products and Business Agents**  
- **Live Product:** https://wagaquote.vercel.app  
- **Live API:** https://waga-quote.onrender.com/shops  
- **Public Repository:** https://github.com/biniambeza/waga-quote  
- **Demo Owner Login (`/login` → `/dashboard`):** `owner@addisbuild.local` / `ChangeMeOwner123!`  
- **Guest Customer Flow (`/chat`):** No sign-up required  

---

## 1. Challenge & Idea
Waga Quote is a web application with an AI agent for **Ethiopian construction material shops**. A customer submits a request in **Amharic, English, mixed language, or voice** and receives an instant, itemized price quote from real shop price lists, then confirms an order (Pickup/Delivery) for owner approval and tracks it via a `WQ-XXXXXX` reference code.

## 2. Starting Point vs. What Works Now
- **Starting point (Thu 24 Dec):** Fresh empty repository and project plan.
- **Working & deployed today:**
  - Multi-shop AI quoting by text & voice in Amharic, English, and mixed input (`/chat`): **Build Quote** broadcasts across 10 clean sample demo shops with PDF/Word/Excel export; **Ask & Compare** includes the supplier map; **`Quote & Order →`** / **`Quote this shop`** opens a verified single-shop quote card.
  - Deterministic pricing engine (`quote-calculator.ts`) with strict unit-family checks, `priceUpdatedAt` per item, `null` delivery fee shown as `Unknown` (never `0`), and 48h `validUntil`.
  - Guest order confirmation (`Confirm Order` on any single-shop `READY` quote) & reference-code tracking (`/order?code=WQ-XXXXXX`).
  - Shop owner portal (`/login` → `/dashboard`) with JWT/RBAC, **`Orders`** tab (confirm/reject with required reason + answer `NEEDS_OWNER` escalations), **`Quotes`** tab (email replies), **`Products & Stock`** tab (CRUD + bulk `.xlsx` import), analytics, **Brevo HTTPS** OTP/credential emails, and live **Chapa API v2 Test Mode** hosted checkout redirect & verification.
  - `21/21` automated QA prompts passing live on Render; `32/32` passing Backend unit tests; clean Frontend `tsc`, `eslint`, and `next build` (0 errors).

## 3. How We Used AI & Mistakes We Caught and Fixed *(Effective Use of AI — 25%)*
We used AI coding assistants to accelerate scaffolding, UI, and tests, while reviewing outputs against live runs and unit tests:
1. **Block-wall BOM override caught in QA (`#20` & `#19`):** On `"20m x 3m block wall 15cm"`, our deterministic BOM calculated `788 blocks + 15 bags cement + 2 m³ sand`, but the LLM wrote `"60 sqm × 12.5 = 300 blocks"` and passed `300` into `projectEstimate` (dropping mortar). On `"estimate 10m x 8m x 0.15m concrete slab"`, it also appended an `OFF_TOPIC` refusal beneath a valid BOM card.  
   *Fix:* Short-circuited `askShopAssistant` to return `calculateEngineeringBom()` directly whenever dimensions match—zero LLM override or appended refusal.
2. **Amharic `ጆንያ` (`jonya`) unit bug:** During live testing of `"15 ጆንያ 50 ኪ.ግ ደርባ ሲሚንቶ"`, the AI asked an unnecessary clarification because it didn't recognize `ጆንያ` as `bag` (`ከረጢት`), and our `detectUnitFamily()` regex also lacked `ጆንያ`.  
   *Fix:* Added `ጆንያ / jonya / ከረጢት = 50 kg bag` (strictly distinct from `ኩንታል / quintal`) to `GeminiService` and `quote-calculator.ts` with a unit test, and verified `HTTP 201` quoting against live sample shop catalogs.
3. **Broken clarification follow-up:** Replying `"yes"` to a `NEEDS_CLARIFICATION` prompt in the AI-generated frontend sent `"yes"` as a standalone request instead of answering the clarification.  
   *Fix:* Updated `sendTextQuote` in `QuoteChatbot.tsx` to carry forward the original `rawRequest`, `shopSlug`, and `clarifications: [reply]` via `requestSingleShopQuote`.
4. **Deprecated model & React lint bug:** The scaffolded code used `gemini-2.5-flash` (which returned `404` on new Google AI Studio keys) and called `setState` synchronously inside `useEffect` (failing ESLint).  
   *Fix:* Upgraded to `gemini-3.5-flash-lite` (verified live) and wrapped effect state updates in `queueMicrotask` with cancellation guards.

## 4. Architecture & Key Design Choice *(Technical Depth — 15%)*
```text
Customer (/chat text or voice)
  → Next.js Frontend (Vercel)
  → NestJS API (Render)
  → Gemini 3.5 Flash Lite (extracts JSON items, qty, units ONLY)
  → Deterministic QuoteCalculator (matches Neon PostgreSQL catalog, checks units, computes totals)
  → Order (WQ-XXXXXX) → Owner /dashboard (Approve/Reject) → Customer /order
```
- **Design choice (and what we rejected):** We **rejected** letting the LLM generate the final price quote or compute totals, because LLMs can hallucinate prices, silently convert `50 kg bag` to `quintal`, or miscalculate sums. AI handles language understanding; code handles money.
- **Failure recovery:** Missing/invalid AI output returns clean `422`/`503` errors with retry; unknown delivery fees stay `null`; unknown items and discounts escalate to `NEEDS_OWNER`; gibberish shows an example prompt.

## 5. Commercial Potential *(20%)*
- **Buyer:** Ethiopian construction material shops and hardware depots handling high daily quote volume.
- **Route to market:** In-person demos at shops (Merkato, Megenagna, Kality, CMC) using their own price list loaded in minutes, starting with a free Starter tier.
- **Cost of doing it by hand:** `40 quotes/day × 5 min = 3.3 staff hours/day` plus lost sales from slow replies and pricing mistakes.
- **Pricing model:** Freemium Starter (`0 ETB/mo`), Pro Supplier (`1,500 ETB/mo`), and Enterprise Yard (`4,500 ETB/mo`), shown on `/plans`.
- **Running costs:** Gemini Flash Lite API usage + Neon PostgreSQL + Vercel/Render hosting (free/low-cost tiers at early scale).
- **Real shop validation:** Demoed in person at **Melese Gizachewu's construction materials store** (Ayat 49, Addis Ababa — team member's uncle). He liked the platform and said he would test it when it launches and pay for a subscription if it improves his online presence and increases profit.

## 6. Constraints & Solutions *(Creative Problem-Solving — 15%)*
- **Chapa v1 → v2 API mismatch:** Our `CHAPA_TEST_PRIV_...` key returned `401` on legacy `api.chapa.co/v1` because new Chapa test keys use **API v2** (`api.chapa.global/v2`, santim amounts, 20-char `merchant_reference` max, uppercase `SUCCESS`).  
  *Solution:* Added dual v1/v2 support in `Backend/src/payments/payments.service.ts` with 18-char `WQ-<base36>-<hex>` references, verified live end-to-end redirecting to `checkout.chapa.global/test/...` and back to `/dashboard` (with `ALLOW_SANDBOX_PAYMENTS=true` opt-in fallback).
- **Render Free Tier SMTP block:** Outbound ports `25`/`465`/`587` are blocked on Render Free Tier, causing Gmail SMTP signup OTPs to hang, while Resend's default sender restricts recipients.  
  *Solution:* Added `5s` SMTP timeouts and integrated the **Brevo HTTPS API** (port `443`, free 300/day to any email address) in `Backend/src/mail/mail.service.ts`, verified live on Render.

## 7. Data Sources & Reused Code
- **Data sources:** 10 clean sample demo Ethiopian construction material shops and synthetic catalogs (public/sample data only; zero personal emails). No customer phone numbers or private personal details are collected *(Chapa's own hosted test checkout accepts Chapa's public test number `251900000000`, which Waga Quote never stores)*.
- **Earlier reused code:** None — built from scratch during 24–25 December 2026 using standard open-source libraries (Next.js, NestJS, Prisma, Tailwind CSS, `@google/genai`, `xlsx`).
- **AI services used:** Google Gemini API (`gemini-3.5-flash-lite`) with OpenRouter fallback (`gemma-4-31b-it:free` → `gemma-4-26b-a4b-it:free` → `openrouter/free`).
