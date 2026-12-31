# Rajesh Fabrics — Premium E-commerce Platform

A full-stack e-commerce platform for **Rajesh Fabrics**, a premium fabric retailer in Hyderabad, India.

## Stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 19, Vite, TypeScript, Tailwind CSS 4, React Router, Framer Motion, Lucide |
| Backend  | Node.js, Express, Prisma ORM, MySQL |
| Auth     | JWT (httpOnly cookies), bcrypt, email OTP (Nodemailer/SMTP) |
| Payments | Razorpay (Phase 5) |
| Uploads  | Multer + Sharp (Phase 2) |

## Repository layout

```
├── client/          # React + Vite storefront & admin UI
│   └── src/
│       ├── api/         # typed API client (cookie-auth fetch wrapper)
│       ├── components/  # Button, Input, Layout, ProtectedRoute, Logo
│       ├── context/     # AuthContext
│       └── pages/       # Home, auth pages, account, admin shell
└── server/          # Express REST API
    ├── prisma/schema.prisma   # full data model (all phases)
    ├── scripts/create-admin.ts
    ├── src/
    │   ├── config/      # env, prisma, mailer
    │   ├── middleware/  # auth, rbac, validate, rate-limit
    │   ├── routes/      # auth, adminAuth, users, health
    │   ├── services/    # otpService
    │   └── utils/       # jwt, password, otp, apiError
    └── tests/           # vitest + supertest
```

## Quick start (development)

### Prerequisites
- Node.js 20+
- MySQL 8 (local or hosted)

### 1. Backend

```bash
cd server
cp .env.example .env          # then edit .env (DATABASE_URL, JWT_SECRET, ...)
npm install
npx prisma migrate dev        # creates tables + initial migration
npm run dev                   # API on http://localhost:4000
```

Create the owner account (no public admin registration exists by design):

```bash
npm run admin:create -- --email=owner@example.com --name="Owner Name" --role=OWNER
# prompts for a password, or pass --password='Str0ngPass1'
```

### 2. Frontend

```bash
cd client
npm install
npm run dev                   # http://localhost:5173 (proxies /api → :4000)
```

### 3. Verify

- API health: `curl http://localhost:4000/api/health`
- Admin panel: `http://localhost:5173/control-panel-secure` (unlinked, noindex)

## Testing

```bash
cd server
npm test          # vitest unit/integration tests (Prisma is mocked; no DB needed)
npm run build     # tsc typecheck + emit
cd ../client && npm run build
```

## Environment variables

See `server/.env.example`. All secrets live server-side only — nothing sensitive is exposed to the frontend.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | MySQL connection string for Prisma |
| `JWT_SECRET` | Signs httpOnly auth cookies (≥32 chars) |
| `SMTP_*` | Nodemailer credentials for OTP/order emails |
| `RAZORPAY_*` | Payment gateway (Phase 5) |
| `CLIENT_URL` | Frontend origin for CORS |

## Development phases

- **Phase 1 (this commit):** project scaffolding, full Prisma schema, customer auth
  (register + email OTP, password login, OTP login, forgot password), admin auth
  (password + OTP, OWNER/STAFF roles), health endpoint, tests.
- **Phase 2:** admin dashboard with sidebar, product/category/colour/variant
  CRUD, image uploads (Multer + Sharp → WebP), inventory overview with
  transaction-safe stock adjustments and movement history, staff module
  permissions, DB migration `20261231000000_init`.
- Phases 3–8 (storefront catalog, cart/checkout, payments, orders, SEO,
  Hostinger deployment) are planned — see `DEPLOYMENT.md` and the project plan.

## Security notes

- Passwords hashed with bcrypt (cost 12); OTPs bcrypt-hashed, 10-min expiry,
  5-attempt limit, resend cooldown + window limits.
- JWT in `httpOnly`, `Secure` (production), `SameSite=Lax` cookies.
- Admin endpoints require `role ∈ {OWNER, STAFF}` **and** an `adminSession`
  token issued only after password + email OTP verification.
- Rate limiting on all auth endpoints; Helmet security headers; zod validation
  on every request body; parameterized queries via Prisma.
- No secrets in the repo — `.env` is gitignored.
