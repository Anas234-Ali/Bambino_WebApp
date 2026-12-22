# Bambino API Documentation (`/api/v1`)

Interactive Swagger UI is served at **`GET /api/v1/docs`** and raw OpenAPI 3.0.3 JSON at **`GET /api/v1/docs.json`**.

## Response Format

Success:
```json
{
  "success": true,
  "message": "OK",
  "data": { ... },
  "meta": { "page": 1, "limit": 20, "total": 12, "totalPages": 1 }
}
```

Error:
```json
{
  "success": false,
  "code": "ERROR_CODE",
  "message": "Human-readable message",
  "details": [],
  "requestId": "uuid"
}
```

## Endpoints

### Health
- `GET /health` & `GET /api/v1/health` — Database & service health status.

### Auth (`/api/v1/auth`)
- `GET /auth/csrf` — Issues double-submit CSRF cookie.
- `POST /auth/register` — Registers a `customer` account (ignores any client-supplied `role`).
- `POST /auth/login` — Authenticates by email or username; sets HttpOnly cookies + returns short-lived access token.
- `POST /auth/refresh` — Rotates refresh token (detects reuse and revokes token family).
- `POST /auth/logout` — Revokes refresh token & clears cookies.
- `POST /auth/logout-all` — Revokes all active sessions for the current user.
- `GET /auth/me` — Returns authenticated user.
- `POST /auth/forgot-password` — Enumeration-safe password reset request.
- `POST /auth/reset-password` — Completes reset using hashed token & revokes existing sessions.
- `POST /auth/change-password` — Changes password & rotates sessions.

### Users (`/api/v1/users`) — Auth Required
- `GET /users/profile`, `PUT /users/profile`
- `GET /users/addresses`, `POST /users/addresses`, `PUT /users/addresses/:id`, `DELETE /users/addresses/:id`
- `GET /users/sessions`, `DELETE /users/sessions/:family`

### Products (`/api/v1/products`)
- `GET /products` — Query params: `q`, `category`, `brand`, `minPrice`, `maxPrice`, `featured`, `newArrival`, `specialOffer`, `inStock`, `sort` (`price_asc`, `price_desc`, `newest`, `rating`, `stock_asc`), `page`, `limit`. (`costPrice` stripped for public callers.)
- `GET /products/:id` — Product details + related products.
- `GET /products/:id/reviews` — Product reviews.
- `POST /products/:id/reviews` — Submit review (recomputes product `rating` and `reviewCount`).
- `POST /products`, `PUT /products/:id`, `POST /products/:id/duplicate`, `DELETE /products/:id?archive=true` — Requires `products:write`.

### Categories (`/api/v1/categories`)
- `GET /categories`, `GET /categories/:id`
- `POST /categories`, `PUT /categories/:id`, `DELETE /categories/:id` — Requires `categories:write`.

### Cart & Wishlist — Auth Required
- `GET /cart`, `POST /cart/items`, `POST /cart/sync`, `PUT /cart/items/:productId/:variantKey`, `DELETE /cart/items/:productId/:variantKey`, `DELETE /cart`
- `GET /wishlist`, `POST /wishlist`, `DELETE /wishlist/:productId`

### Orders (`/api/v1/orders`)
- `POST /orders` — Server-side checkout pricing, coupon verification, atomic stock deduction, `Idempotency-Key` support, COD active.
- `GET /orders/my-orders` — Lists orders belonging to the authenticated user or signed guest cookie.
- `GET /orders/:id` — Owner or admin/staff only (IDOR protected).
- `GET /orders/:id/track` — Timeline status tracking (owner or admin/staff only).
- `PATCH /orders/:id/status` — Update status, tracking, admin notes; auto-restores stock once on cancel/return (`orders:update`).
- `PATCH /orders/:id/notes` (`orders:update`)
- `POST /orders/:id/whatsapp-log` (`orders:update`)
- `POST /orders/:id/restore-coupon` (`orders:update`)

### Coupons (`/api/v1/coupons`)
- `POST /coupons/validate` — Authoritative server-side coupon evaluation.

### Reviews Gallery (`/api/v1/reviews`)
- `GET /reviews` — Homepage review screenshots.
- `POST /reviews`, `PUT /reviews/:id`, `DELETE /reviews/:id` — Requires `reviews:moderate`.

### Uploads (`/api/v1/uploads`) — Admin/Staff
- `POST /uploads/image?folder=products|variants|reviews` — Single validated image upload (MIME + magic bytes check).
- `POST /uploads/images?folder=products` — Multi-image upload (up to 8 files).

### Payments & Settings
- `GET /settings` — Public store configuration (WhatsApp, shipping fee, free shipping threshold, order statuses).
- `GET /payments/methods` — Available payment providers and configuration status.
- `POST /payments/webhook/paymob` — HMAC-SHA512 verified webhook endpoint.
- `POST /payments/webhook/paytabs` — Placeholder returning `503` until configured.

### Admin (`/api/v1/admin`) — Admin/Staff RBAC
- `GET /admin/dashboard`, `GET /admin/analytics` (`dashboard:view`)
- `GET /admin/products` (`products:read`)
- `GET /admin/orders`, `POST /admin/orders/:id/whatsapp-send` (`orders:read`/`orders:update`)
- `GET /admin/customers`, `PUT /admin/customers/:id`, `POST /admin/customers/merge`, `DELETE /admin/customers/:id`
- `GET /admin/coupons`, `POST /admin/coupons`, `PUT /admin/coupons/:id`, `PATCH /admin/coupons/:id/toggle`, `POST /admin/coupons/:id/reset-usage`, `DELETE /admin/coupons/:id`
- `GET /admin/notifications`, `PATCH /admin/notifications/read-all`, `PATCH /admin/notifications/:id/read`, `DELETE /admin/notifications`
- `GET /admin/settings`, `PUT /admin/settings`
- `GET /admin/catalog/export`, `POST /admin/catalog/import`
- `GET /admin/staff`, `POST /admin/staff`, `PUT /admin/staff/:id` (Admin only)
- `GET /admin/audit-logs` (Admin only)
