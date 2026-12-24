# Waga Quote

**DevFest Addis 2026 Hackathon · Challenge 04: AI Products and Business Agents**  
Build: 24–25 December 2026 · Status: Planned, in development

---

## 1. Summary

Waga Quote is a web app with an AI agent that takes a customer's request in Amharic or English and returns a price quote from a shop's real price list. The customer can then order, and the owner approves.

**One job:** request to quote, for one type of business (construction materials).

---

## 2. Tech Stack

- **Framework:** [Next.js](https://nextjs.org/) (App Router, React, TypeScript)
- **Styling:** [Tailwind CSS](https://tailwindcss.com/)
- **AI / NLU:** Google Gemini API (structured item & quantity extraction)
- **Database:** PostgreSQL (e.g., Neon) — *for shops, products, quotes, and orders*
- **Hosting:** Vercel

---

## 3. Problem

Shops prepare quotes by hand. This takes staff time, causes mistakes, and late replies may lose sales. _To be confirmed with a real shop._

| Today, by hand | With Waga Quote |
|---|---|
| Staff reads the request | AI reads it |
| Looks up each price | App matches the price list |
| Adds up the total | Code calculates it |
| Replies when free | Quote appears right away |

---

## 4. Users

- **Customer:** requests a quote and orders, with no sign-up.
- **Shop owner:** handles exceptions and approves orders.

---

## 5. Workflow

```mermaid
flowchart TD
    A[Customer opens shop link] --> B[Types request]
    B --> C[AI extracts items and quantities]
    C --> D{Match price list}
    D -- Vague --> E[Ask customer]
    E --> C
    D -- Unknown or discount --> F[Owner answers]
    D -- Clear --> G[Code builds quote]
    F --> G
    G --> H[Customer confirms order]
    H --> I{Owner approves?}
    I -- Yes --> J[Confirmed]
    I -- No --> K[Rejected with reason]
```

Payment and collection happen outside the app.

---

## 6. Scope

**Must have**

- Amharic and English requests
- Clarifying questions
- Quote with unit prices, delivery fee, total, date and validity
- "Price last updated" date on each item
- Order with pickup or delivery
- Password-protected owner page
- Order status by reference code

**If time allows:** PDF download, price list upload, second shop, follow-up message.

**Not included:** online payment, customer accounts, Telegram bot, maps, ratings, stock management.

---

## 7. Business Rules

- Prices come only from the shop's price list.
- Units must match, for example a 50 kg bag is not a quintal.
- An unknown delivery fee is shown as unknown, never as zero.
- The agent never gives discounts, promises stock or confirms orders alone.

---

## 8. Architecture

`Customer page → Next.js Server / API → Gemini API → Price list match → Quote calculation → Database → Owner page`

**Design choice:** the AI reads the request, and code does the pricing. We rejected letting the AI write the whole quote because it could invent prices or add wrongly.

| Record | Main fields |
|---|---|
| Shop | `shop_id`, `name`, `link` |
| Product | `shop_id`, `names` (Amharic, English), `aliases`, `unit`, `price`, `updated_date` |
| Quote | `shop_id`, `items`, `delivery_fee`, `total`, `valid_until` |
| Order | `shop_id`, `quote`, `reference_code`, `delivery_method`, `status` |

---

## 9. Failure Handling

| Situation | Response |
|---|---|
| AI is unavailable | Clear message and retry |
| AI returns invalid output | Reject it and ask the customer to rephrase |
| Unclear item or quantity | Ask the customer |
| Unknown item or discount | Send to the owner |
| Nonsense input | Show an example of what to type |

---

## 10. Getting Started (Planned Setup)

```bash
# Install dependencies
npm install

# Run the development server
npm run dev
```

### Environment Variables

Create a `.env.local` file (never commit secrets to the repository):

```env
GEMINI_API_KEY=your_gemini_api_key
DATABASE_URL=your_database_connection_string
OWNER_PASSWORD=your_owner_page_password
```

---

## 11. Commercial Potential

- **Buyer:** construction material shops that quote often
- **Route to market:** visit shops and demonstrate with their own price list
- **Cost of doing it by hand:** _requests per day × minutes each × staff cost per minute_
- **Price:** _monthly fee, after asking shop owners_
- **Running costs:** _AI usage and hosting, to be measured_

---

## 12. Data, Privacy and Rules

- Public data only. **Ask the organisers whether a price list shared with permission is allowed.**
- No customer phone numbers or personal details are collected.
- API keys stay on the server and out of the repository.
- Earlier reused code must be declared.

---

## 13. Test Plan

- Mixed Amharic and English, typos and short forms
- Unknown items, discounts and huge quantities
- Totals checked by hand
- A first-time user orders on a phone without help

---

## 14. Timeline

| Time | Goal |
|---|---|
| Thu 12:00 | Confirm challenge and idea |
| Thu 14:00 (CP1) | One request to one quote, online |
| Thu 20:00 (CP2) | Full order and approval flow |
| Fri 08:00 (CP3) | Messy input testing |
| Fri 14:00 (CP4) | Shop feedback, fixes, first video |
| Fri 20:00 | Final submission |
| Sat | Finals, if selected |

---

## 15. Submission Checklist

- [ ] Live link, with demo owner access for judges
- [ ] Public repository with commit history
- [ ] Two-minute video, no slides
- [ ] One-page description
- [ ] All four checkpoints sent
- [ ] One AI mistake recorded with its fix
- [ ] One constraint and solution recorded
- [ ] A real shop's feedback and price

---

## 16. Future

More shops, more sectors, price list upload, payments, and a supplier marketplace once enough shops join.
