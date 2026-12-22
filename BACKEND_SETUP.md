# Bambino Backend Setup Guide

## Prerequisites

- **Node.js** `>= 18.0.0` (tested on Node `v24.22.0`)
- **MongoDB** (local Community Server or MongoDB Atlas cluster URI)

## 1. Install Dependencies

```bash
# Root frontend
npm install

# Backend API
cd backend
npm install
```

## 2. Configure Environment Variables

Copy `backend/.env.example` to `backend/.env` and set strong, unique values:

```bash
cp backend/.env.example backend/.env
```

Generate cryptographic secrets:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Required variables:

| Variable | Description |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string (local or Atlas SRV URI) |
| `JWT_ACCESS_SECRET` | Secret for short-lived access tokens (min 16 chars; 48+ bytes recommended) |
| `JWT_REFRESH_SECRET` | Secret for refresh token operations |
| `CSRF_SECRET` | CSRF signing secret |
| `GUEST_TOKEN_SECRET` | Secret for signed HttpOnly guest order ownership cookie |
| `INITIAL_ADMIN_EMAIL` | Admin email for one-time bootstrap script |
| `INITIAL_ADMIN_USERNAME` | Admin login username |
| `INITIAL_ADMIN_PASSWORD` | Strong initial admin password (min 10 chars) |
| `ALLOWED_ORIGINS` | Comma-separated frontend origins allowed by CORS |

> **Never commit `backend/.env` to source control.** It is ignored by `backend/.gitignore`.

## 3. Seed Database & Create Initial Admin

The seed script imports the exact existing storefront catalog (4 categories, 12 products, 2 hidden coupons, 5 customer review gallery screenshots) and creates the initial admin user idempotently:

```bash
cd backend
npm run seed
```

To bootstrap only the admin user:

```bash
npm run seed:admin
```

## 4. Run in Development

Start the backend API on `http://localhost:5000`:

```bash
cd backend
npm run dev
```

In a second terminal, start the React/Vite frontend on `http://localhost:5173` (configured to proxy `/api` and `/uploads` to `http://localhost:5000` so HttpOnly cookies work seamlessly same-origin):

```bash
npm run dev
```

Interactive OpenAPI / Swagger documentation is available at:
`http://localhost:5000/api/v1/docs`

## 5. Run Automated Tests

The backend test suite uses **Vitest + Supertest + mongodb-memory-server** (no external MongoDB required to run tests):

```bash
cd backend
npm test
```

## 6. External Optional Integrations

- **SMTP Email (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`)**: If omitted, emails are **not** sent and the API honestly reports `mode: "unconfigured_fallback"`.
- **WhatsApp Business Cloud API (`WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`)**: If omitted, the app uses a safe click-to-WhatsApp (`https://wa.me/...`) URL fallback and never claims a message was sent automatically.
- **Online Payments (`PAYMOB_*`, `PAYTABS_*`)**: Cash on Delivery (`cod`) is fully operational. Online payment providers return `503 PAYMENT_PROVIDER_NOT_CONFIGURED` until live merchant credentials are configured.
