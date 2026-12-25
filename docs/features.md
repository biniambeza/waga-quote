# Built Features

## 1. AI Assistant & Buyer Chat (`/chat`)

- **Amharic & English Text + Voice:** Understands English, Amharic (`አማርኛ`), mixed text, typos, and phonetic spellings (*simnto*, *dangot*, *rebr*, *blkt*, *jonya*, *kuntal*).
- **Photo-to-Quote (BOQ Reader):** Upload a photo of a handwritten or printed material list via the **Photo** button; Gemini Vision extracts items, fixes spelling, and broadcasts or compares automatically.
- **One-Click Voice Quote Broadcast:** Record a voice request in **Build Quote** mode to transcribe, spell-check, detect location, and broadcast to matching shops.
- **Spell-Corrected Multi-Shop Quote Broadcasting:**
  - Cleans typos **before** sending to shops and shows the buyer the corrected quote.
  - Targets a specific area if mentioned (e.g., *Kality*, *Bole*) or sends to **all registered shops**.
  - Emits amber **Important Guardrail Notice** banners (`DISCOUNT_REQUESTED`, `UNIT_MISMATCH`, `NO_CATALOG_MATCH`) and flags affected quotes **`NEEDS_OWNER`**.
  - Returns confirmation with shop list, contact emails, map pin links, and **`Quote & Order →`** to jump to a single-shop quote card.
- **Guest Order Confirmation & Tracking (`/order`):** From any single-shop `READY` quote, click **`Confirm Order`** (Pickup/Delivery) to receive a **`WQ-XXXXXX`** reference code and track live status on `/order?code=WQ-XXXXXX`. Unpriced clarification quotes hide `0 ETB` cards and show **`Pending clarification`**.
- **Interactive Multi-Pin Map (`SuppliersMap`):** Plots all returned companies on a single OpenStreetMap view with numbered pins (`#1`, `#2`, ...), buyer GPS pin, clickable info cards, and a **Show Map / Hide Map** toggle.
- **Delivery-Included Total Ranking & Side-by-Side Winner Matrix:** Deterministically computes `(qty × unitPrice) + deliveryFee` and highlights **Best Unit Price**, **Lowest Delivery**, **Closest Shop**, and **Best Delivered**.
- **Project / Bundle Cost Estimator:** Extracts quantities for multi-item requests and calculates exact ETB subtotals strictly from real DB prices.
- **Multi-Turn Memory & Follow-Up Chips:** Sends the last 6 conversation turns and displays 3 clickable follow-up prompts after every reply.
- **Budget Filtering & Off-Topic Guardrails:** Strictly filters out items exceeding numeric budget caps (e.g., *"under 1200"*), handles greetings warmly, and declines unrelated topics.
- **Persistent Chat History:** Conversations are stored cleanly in `localStorage`, grouped by **Today / Yesterday / Earlier**, searchable, reopenable, and deletable individually or via **Clear all**.
- **Printable / Downloadable Quote Sheets:** One-click **PDF**, **Word (`.doc`)**, and **Excel (`.xlsx`)** comparison downloads on broadcast confirmation cards.

## 2. Shop Owner Dashboard (`/dashboard`)

- **Analytical Overview (`DashboardAnalytics`):**
  - 5 live KPI cards: **Total Quoted Value**, **Total Quotes**, **Inventory Value**, **Stock Health %**, and **Search Visibility Tier**.
  - **7-Day Quote Activity** interactive bar chart.
  - **Inventory Breakdown** SVG donut chart (Healthy / Low Stock ≤ 25 / Out of Stock).
  - **Top Quoted Materials**, **Low Stock Alerts**, quota progress bars, and recent quotes feed.
- **Pricing & Restock Advisor (`PricingAdvisorCard`):** Compares catalog prices and stock against anonymous live market listings, flagging `RESTOCK_URGENT`, `OVERPRICED`, and `LOWEST`.
- **Products & Stock Management:** Add/delete products, multi-image uploads via Cloudinary, Excel/CSV bulk import, live search, and status filter chips (`All` / `In Stock` / `Low` / `Out`).
- **Quotes & Email Replies:** Displays clean spell-corrected buyer quotes, status filter chips (`All` / `Ready` / `Replied`), and inline **Send Email Reply** forms powered by **Brevo HTTPS API** (with Gmail SMTP / Resend fallback).
- **Orders & Escalations (`Orders` tab):** Displays pending/confirmed/rejected orders (`WQ-XXXXXX`) with **`Confirm Order`** and **`Reject`** (requiring a rejection reason), plus a **Needs Owner Answer (Escalations)** queue for `NEEDS_OWNER` quotes.
- **Multi-Shop Switcher with Ownership Lock:** Owners can add multiple shops (paid plans via `/plans` + Chapa). Switching shops always locks and opens the **Shop Login pop-up (`ShopLoginModal`)**, enforcing strict backend ownership verification.
- **Shop Profile & Map:** Edit branding, Cloudinary logo/yard photos, delivery fee rules, address, and map pin.
- **Security & Password:** Separate forms for updating the dedicated **Shop Login Password** and the personal **Owner Email Password**.

## 3. Onboarding, Auth & Billing

- **User-Only Registration (`/register`):** Name, email, horizontal 5-segment password strength bar, and 6-digit email OTP verification. Independent shop registration is disabled — shops are added inside a logged-in account.
- **Redesigned Split-Screen Login (`/login`):** Architectural full-bleed store imagery with flat styling. Every login redirects straight to `/chat`.
- **Dedicated Packaging Page (`/plans`):** 3-column layout (**Starter** FREE, **Pro Supplier** 1,500 ETB/mo, **Enterprise Yard** 4,500 ETB/mo) with 3-step onboarding progress indicator.
- **Chapa Checkout (`/checkout`):** Supports **Chapa API v2** (`CHAPA_TEST_PRIV_...` / `api.chapa.global/v2`) and legacy v1 (`CHASECK_TEST-...`) with server-side verification, automatic plan activation, credential email dispatch, and opt-in `ALLOW_SANDBOX_PAYMENTS=true` fallback.

## 4. Landing Page (`/`)

- **Flat, Editorial, Gradient-Free & Emoji-Free Design:** Transparent navbar over a full-bleed generated construction store hero background, followed strictly by **About**, **How It Works**, **Price Plans**, **FAQ**, and **Footer**.
