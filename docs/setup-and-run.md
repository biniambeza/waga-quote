# Setup & Running Locally

## Prerequisites

- **Node.js 20+** and **npm**
- **Neon PostgreSQL** database URL
- **Google Gemini API key** (or OpenRouter key for text-only)
- *(Optional)* **Cloudinary** credentials for image uploads
- *(Optional)* **Resend** API key for email OTPs, credentials, and quote replies
- *(Optional)* **Chapa** test/live secret key (`CHASECK_TEST-...`) for live checkout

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
RESEND_API_KEY="your-resend-key"
EMAIL_FROM="Waga Quote <onboarding@resend.dev>"
CHAPA_SECRET_KEY="CHASECK_TEST-your-chapa-test-key"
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
