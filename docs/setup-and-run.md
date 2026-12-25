# Setup & Running Locally

## Prerequisites

- **Node.js 20+** and **npm**
- **Neon PostgreSQL** database URL
- **Google Gemini API key** (or OpenRouter key for text-only)
- *(Optional)* **Cloudinary** credentials for image uploads
- *(Optional)* **Brevo** API key (`BREVO_API_KEY` + verified `BREVO_SENDER_EMAIL`) — recommended on Render Free Tier since outbound SMTP is blocked
- *(Optional)* **Gmail SMTP** (`GMAIL_USER` + `GMAIL_APP_PASSWORD`) for local dev, or **Resend** (`RESEND_API_KEY`) fallback
- *(Optional)* **Chapa** API v2 (`CHAPA_TEST_PRIV_...`) or legacy v1 (`CHASECK_TEST-...`) secret key — leave blank with `ALLOW_SANDBOX_PAYMENTS=true` for sandbox demo mode

## Environment Variables (`Backend/.env`)

Copy `Backend/.env.example` to `Backend/.env` and set:

```env
DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require"
JWT_SECRET="your-random-secret"
JWT_EXPIRES_IN_SECONDS=86400
PORT=3001
FRONTEND_URL="http://localhost:3000"

GEMINI_API_KEY="your-gemini-key"
GEMINI_MODEL="gemini-3.5-flash-lite"

# Optional integrations
CLOUDINARY_CLOUD_NAME="your-cloud-name"
CLOUDINARY_API_KEY="your-cloudinary-api-key"
CLOUDINARY_API_SECRET="your-cloudinary-api-secret"
BREVO_API_KEY="xkeysib-your-brevo-key"
BREVO_SENDER_EMAIL="your-verified-sender@gmail.com"
BREVO_SENDER_NAME="Waga Quote"
RESEND_API_KEY="your-resend-key"
EMAIL_FROM="Waga Quote <onboarding@resend.dev>"
GMAIL_USER=""
GMAIL_APP_PASSWORD=""
CHAPA_SECRET_KEY="CHAPA_TEST_PRIV_your-chapa-v2-test-key"
ALLOW_SANDBOX_PAYMENTS="false"
```

## Database Setup

```powershell
cd Backend
npm install
npm run db:generate
npm run db:push
npm run db:seed
```

## Start Development Servers

**Backend (`http://localhost:3001`):**
```powershell
cd Backend
npm run start:dev
```

**Frontend (`http://localhost:3000`):**
```powershell
cd Frontend
npm install
npm run dev
```

## Build & Test

```powershell
# Backend
npm --prefix Backend run build
npm --prefix Backend test

# Frontend
Frontend\node_modules\.bin\tsc.cmd -p Frontend/tsconfig.json --noEmit
npm --prefix Frontend run build
```

## Seeded Demo Accounts

| Role | Email | Password | Shop Unlock Username | Shop Password |
| --- | --- | --- | --- | --- |
| Primary Shop Owner | `owner@addisbuild.local` | `ChangeMeOwner123!` | `addisbuild-1001` | `ShopPass123!` |
| Kality Mega Owner | `owner.kality-mega-cement@wagaquote.local` | `ChangeMeOwner123!` | `kalitymega-1002` | `ShopPass123!` |
| Kality Crown Owner | `owner.kality-crown-materials@wagaquote.local` | `ChangeMeOwner123!` | `kalitycrown-1003` | `ShopPass123!` |
| Demo Buyer | `buyer@wagaquote.local` | `ChangeMeBuyer123!` | — | — |
| Platform Admin | `admin@wagaquote.local` | `ChangeMeAdmin123!` | — | — |
