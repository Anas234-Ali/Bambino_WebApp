# Bambino Security Architecture (`SECURITY.md`)

## Implemented Security Controls

1. **Authentication & Session Security**
   - Passwords hashed with `bcryptjs` (salt rounds: `12`).
   - Short-lived JWT access tokens (`15m` default) kept **in memory only** on the frontend (never in `localStorage`).
   - Refresh tokens stored **hashed (SHA-256)** in MongoDB inside `HttpOnly`, `SameSite`, and production-`Secure` cookies scoped to `/api/v1/auth`.
   - **Refresh token rotation with reuse detection**: replaying a revoked refresh token immediately revokes the entire token family.
   - Brute-force protection: login rate limiter (`15` failed attempts / 15m) plus per-account lockout (`5` failures → `15m` lock).
   - Generic authentication errors and enumeration-safe password reset responses.
   - Admin accounts can **never** be created via public registration (role is hardcoded to `customer` server-side). Initial admin is bootstrapped via environment variables (`npm run seed:admin`).

2. **Role-Based Access Control (RBAC) & IDOR Protection**
   - Three roles: `customer`, `staff` (granular permission array), and `admin`.
   - Every protected route enforces `authenticate` + `authorize(...)` / `requirePermission(...)` on the server.
   - Customers can access only their own addresses, cart, wishlist, sessions, and orders.
   - Guest orders are protected via a signed `HttpOnly` guest cookie (`bambino_guest_token`).
   - `costPrice`, `costTotal`, `adminNotes`, `passwordHash`, reset tokens, and internal IDs are stripped from public/customer responses.

3. **Server-Side Integrity**
   - Checkout **never trusts** client-submitted prices, discounts, shipping fees, or totals.
   - Product stock is decremented atomically (with MongoDB transactions when running on a replica set/Atlas, and compensating rollback on standalone MongoDB).
   - Duplicate checkout submissions are prevented with `Idempotency-Key`.
   - Cancelled/returned orders restore stock **exactly once** (`stockDeducted` flag guard).

4. **HTTP, Input & Injection Protection**
   - `helmet` security headers (`x-powered-by` disabled, `nosniff`, frame/XSS protections).
   - Strict CORS allowlist via `ALLOWED_ORIGINS` with `credentials: true`.
   - Double-submit cookie CSRF protection (`X-CSRF-Token`) on state-changing cookie-authenticated routes.
   - `express-rate-limit` for general API, auth, checkout, and coupon validation endpoints.
   - `zod` request validation on all mutating endpoints.
   - `express-mongo-sanitize` + recursive prototype-pollution key sanitizer (`__proto__`, `constructor`, `prototype`, `$`, `.`).
   - Plain-text HTML stripping (`stripHtml`) and safe image URL validation (blocks `javascript:` and SVG/HTML XSS data URLs).
   - File upload validation checks both MIME type **and binary magic bytes** (JPG, PNG, WebP, AVIF) with `5MB` size limit.
   - Request payload size limit (`4MB`).

5. **Observability & Error Handling**
   - Structured JSON logging with automatic redaction of passwords, tokens, cookies, and authorization headers.
   - Centralized error handler hides stack traces and internal errors in production (`NODE_ENV=production`).
   - `AuditLog` collection records sensitive actions (registrations, logins, failed logins, product/coupon/order/customer/settings/staff changes).

## Production Requirements

- Set `NODE_ENV=production`, `COOKIE_SECURE=true`, and strong random secrets (48+ bytes) for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`, and `GUEST_TOKEN_SECRET`.
- Serve behind HTTPS (TLS termination at reverse proxy/load balancer; `forceHttpsInProd` enabled).
- Use MongoDB Atlas (or replica set) for multi-document transaction support and automated backups.
- Swap `persistUploadedImage` in `backend/src/middleware/upload.js` to S3/Cloudinary for persistent multi-instance media storage.
