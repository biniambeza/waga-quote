# WagaQuote AI System — Detailed Guide

WagaQuote uses **Google Gemini (`gemini-3.5-flash-lite`)** (with automatic OpenRouter free-model fallback) paired with **deterministic NestJS backend code** so buyers get fast, natural, multilingual help while **every price, unit, distance, and total stays grounded in Neon PostgreSQL** *(the 10 seeded Addis Ababa shops use sample/demo price lists)*.

> **Core Design Rule:** AI reads, transcribes, extracts, spell-checks, and explains. Backend code validates units, queries real prices, computes all math, enforces budgets, and sends emails.

---

## 1. End-to-End AI Pipeline

```mermaid
flowchart TD
    In["Buyer Input (Text / Voice / Photo)"] --> Mode{Request Type}
    Mode -- Voice --> Transcribe["Gemini Audio Transcription (AM / EN)"]
    Mode -- Photo --> Vision["Gemini Vision BOQ Reader"]
    Mode -- Text --> Router["Intent & Greeting Check"]
    Transcribe --> Router
    Vision --> Router
    Router -- "Dimensions (Slab / Wall / Plaster)" --> BOM["Deterministic BOM Calculator (Short-circuits AI)"]
    BOM --> SaveBOM["Live DB Price Estimate (Zero LLM Math)"]
    Router -- "Advice / Search / Compare" --> PreFilter["Smart Neighborhood Alias Pre-Filter"]
    PreFilter --> Ask["Gemini answerShopQuestion (+ Glossary & Few-Shot + Memory)"]
    Ask --> CodeCheck["Code Enrichment (DB Prices, Dedup, Multi-Item Balance, Budget Filter, Delivery Total, Winner Matrix)"]
    Router -- "Quote Broadcast" --> Clean["Gemini parseAndCorrectQuoteBroadcast (Spell-Check + Area + Items + Discount Flag)"]
    Clean -- "Not a quote (e.g. advice)" --> PreFilter
    Clean -- "Valid quote" --> Match["Code Matches Items, Checks Units & Emits Warnings (NEEDS_OWNER)"]
    Match --> Save["Save Quotes + Buyer Address + Distance to Neon DB"]
    Save --> Export["Buyer Gets Confirmation + PDF / Word / Excel Exports"]
```

---

## 2. All AI Features in Detail

### A. Multilingual & Typo-Tolerant Understanding
- Handles **English**, **Amharic (`አማርኛ`)**, **mixed Amharic/English**, **phonetic Latin Amharic**, and real-world **typos/shorthand**.
- Powered by [waga-knowledge.ts](../Backend/src/gemini/waga-knowledge.ts):
  - **Construction Glossary:** `siminto` / `sminto` / `ሲሚንቶ` → cement, `dangot` → Dangote OPC, `drba` → Derba PPC, `rebr` / `ferro` / `biret` / `ብረት` → rebar, `blkt` / `bloket` → hollow concrete block, `ashw` / `ashewa` → river sand, `ttr` / `teter` → gravel 02, `korkoro` → corrugated iron sheet, `shibo` → binding wire, `mismar` → nails, `kelem` → paint.
  - **Strict Unit Separation:** `jonya` / `ጆንያ` / `keretit` / `ከረጢት` / `bag` = **`50 kg bag`**, strictly separated from `kuntal` / `ኩንታል` = **`quintal (100 kg)`**.
  - **Neighborhood Alias Map:** `akaki` / `ቃሊቲ` → `Kality`, `gerji` / `edna mall` → `Bole`, `ayat` / `summit` / `tafo` → `CMC`, `lebu` → `Jemo`, `old airport` / `bisrate gabriel` → `Sarbet`, `gojjam berenda` → `Merkato`, `churchill` → `Piassa`.

### B. Voice Input & One-Click Voice Broadcast
- Endpoints: `POST /quotes/voice`, `POST /quotes/ask/voice`, `POST /quotes/broadcast/voice`.
- Records audio in the browser (up to 10 MB), transcribes verbatim on the server via Gemini preserving **Ge'ez Amharic script, English, brands, quantities, and units**.
- Supports **multi-turn memory** (`history`) on voice comparison follow-ups.

### C. Photo-to-Quote (Vision BOQ & Handwritten List Reader)
- Endpoint: `POST /quotes/from-image`.
- Buyers upload a photo of a handwritten material list, printed Bill of Quantities (BOQ), or site note.
- Gemini Vision extracts every visible material, brand, unit, and quantity, corrects obvious spelling errors, and either **broadcasts** (in `Build Quote` mode) or **compares** (in `Ask & Compare` mode).

### D. Smart Multi-Intent & Scattered-Question Decomposition
- Guided by **Few-Shot Examples** and **Rule 10 (Multi-Intent Decomposition)** in [gemini.service.ts](../Backend/src/gemini/gemini.service.ts).
- When a buyer sends a messy message combining greeting + location + budget + delivery + comparison + stock in one paragraph (e.g., *"selam bro akaki akababi under 1250 birr derba siminto be snt new? delivery yalew?"*), the AI decodes and answers **every part** in one organized response.

### E. Auto-Routing Between Quote Mode and Advice Mode
- If a buyer stays in **`Build Quote`** mode and asks an advice/comparison question (e.g., *"what is better cement product?"*), `broadcastQuote` automatically detects `isValidQuote === false` and routes straight to **`askShopAssistant`** — returning real DB prices and comparison cards instead of an error.

### F. Structured Query Metadata & Budget Filtering
- Gemini returns structured `queryMeta`: `maxBudgetEtb`, `budgetInclusive`, `targetQuantity`, and `preferredArea`.
- Backend code **deterministically overwrites** every comparison row's `priceEtb`, `inStock`, and `stockQty` from Neon PostgreSQL and **strictly filters out over-budget items**.
- If 0 items match a buyer's budget cap, returns an honest `budgetNotice` instead of inventing or showing over-budget options.

### G. Spell-Corrected Multi-Shop Quote Broadcasting + Exports
- Endpoint: `POST /quotes/broadcast`.
- Fixes all typos before saving so **shops never receive misspelled text**.
- Targets **only** shops in the specified neighborhood (if named) or **all registered shops**.
- Extracts structured `items[]` and runs **deterministic catalog matching** per shop (strict unit locking, `(shop, product, unit)` deduplication, and multi-material row balancing in `askShopAssistant`) to compute `subtotal`, `deliveryFee`, `total`, and GPS `distanceKm` (via Haversine).
- Emits structured **`warnings[]`** (`DISCOUNT_REQUESTED`, `UNIT_MISMATCH`, `NO_CATALOG_MATCH`) rendered as amber **Important Guardrail Notice** banners and marks affected broadcast quotes as **`NEEDS_OWNER`** so they appear in the owner dashboard's **`Orders`** tab escalations queue.
- Sorts suppliers by lowest total → closest distance and shows each buyer:
  - Corrected quote text sent
  - Contacted shop list with logo, address, email, distance, delivery fee, map pin, and **`Quote & Order →`** button (single-shop quote card + **`Confirm Order`**)
  - One-click **PDF**, **Word (`.doc`)**, and **Excel (`.xlsx`)** comparison downloads
- Displays a **New Quote Announcement** banner + **Buyer Address** + **Distance** inside each shop owner's `/dashboard`.

### H. Deterministic Engineering BOM Calculator (Short-Circuits AI)
- Module: [bom-calculator.ts](../Backend/src/quotes/bom-calculator.ts).
- Whenever dimensions match a known job, `askShopAssistant` **short-circuits Gemini completely** (zero LLM call, zero hallucinated overrides, ~134–420ms live) and prices exact code-computed quantities from the cheapest complete in-stock sample shop:
  - **Concrete Slab** (`10m x 8m x 0.15m slab`) — 1:2:4 mix with 1.54 dry-volume factor → cement bags, sand m³, gravel m³.
  - **Block Wall** (`20m x 3m block wall 15cm`) — 12.5 HCB blocks/m² (+5% wastage) + mortar cement & sand.
  - **Plastering** (`100 m2 plaster`) — 1:4 cement-sand mix.

### I. Side-by-Side Winner Matrix & Price Insights
- Computed deterministically in code across matched DB rows:
  - **Best Unit Price** · **Lowest Delivery** · **Closest Shop** · **Best Delivered Total** (`qty × unitPrice + deliveryFee`)
  - **Lowest / Average / Highest / Max Savings** bar
  - **Multi-Pin Interactive Map (`SuppliersMap`)** plotting every shop pin + buyer GPS pin together.

### J. Multi-Turn Conversation Memory & Smart Follow-Ups
- Sends the last **6 conversation turns** so follow-ups like *"which one has the cheapest delivery?"* or *"estimate 50 bags of that"* resolve cleanly.
- Generates **3 clickable follow-up suggestion chips** tailored to the buyer's language after every answer.

### K. Shop Owner Pricing & Restock Advisor
- Endpoint: `GET /shops/me/pricing-advisor`.
- Compares a shop's real catalog prices and stock quantities against anonymous market peers in Neon DB and flags **`RESTOCK_URGENT`**, **`OVERPRICED`**, **`LOWEST`**, and **`COMPETITIVE`** items.

---

## 3. Reliability, Safety & Guardrails

- **Greetings Welcomed:** Friendly replies in English/Amharic (`hi`, `selam`, `ሰላም`, etc.).
- **Strict Off-Topic Refusal:** Politely refuses non-construction topics (sports, coding, weather, trivia).
- **Zero Discounts / Zero Fake Prices:** AI never promises stock, invents prices, or grants discounts. Broadcast discount requests and unit mismatches trigger amber guardrail banners (`DISCOUNT_REQUESTED`, `UNIT_MISMATCH`, `NO_CATALOG_MATCH`) and escalate to **`NEEDS_OWNER`**.
- **Sample Data Honesty:** The 10 seeded Addis Ababa shops use synthetic/demo price lists (clearly labeled on the landing page and docs). Unpriced clarification quotes hide `0 ETB` cards and show **`Pending clarification`**.
- **Honest Delivery Fees:** Unknown `deliveryFee` stays `null` and displays `"Unknown (Owner confirms)"` — never `0 ETB`.
- **Transient Error Retry & OpenRouter Fallback:** `callGeminiWithRetry` retries transient `429`/`500`/`503`/`504`/network errors with backoff and supports automatic OpenRouter fallback (`google/gemma-4-31b-it:free` → `google/gemma-4-26b-a4b-it:free` → `openrouter/free`) when using an `sk-or-` key.

---

## 4. How to "Train" & Evaluate the AI

You do not need fine-tuning (which locks in stale prices). Improve accuracy continuously with:
1. **Expand [waga-knowledge.ts](../Backend/src/gemini/waga-knowledge.ts)** — add new slang, brands, neighborhood aliases, and messy few-shot examples.
2. **Run the evaluation harness** (`Backend/scripts/eval-ai.mjs`):
   ```powershell
   node Backend/scripts/eval-ai.mjs
   ```
   Tests greetings, Amharic aliases, budget filters, rebar typos, slab/wall BOMs, discount traps, unit strictness, and off-topic refusals.
3. **Keep shop product `aliases` rich** in PostgreSQL (English + Amharic + common typos).
