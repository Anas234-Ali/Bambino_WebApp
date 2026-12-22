# Bambino Baby Stroller — Full-Stack E-Commerce Platform

Complete full-stack transformation of the **Bambino Baby Stroller** storefront and admin dashboard built with:

- **Frontend:** React 18, Vite 6, React Router 6, Tailwind CSS, Framer Motion, Recharts, jsPDF, html2canvas, Arabic/English (RTL/LTR), Light/Dark theme, Sound feedback.
- **Backend:** Node.js (ES Modules), Express.js, MongoDB + Mongoose, JWT + HttpOnly Refresh Token Rotation, RBAC (`customer`, `staff`, `admin`), Zod validation, Helmet, CORS allowlist, Rate Limiting, CSRF double-submit protection, Swagger/OpenAPI docs.

## Quick Start

### 1. Install Dependencies

```bash
npm install
cd backend && npm install
```

### 2. Configure Backend Environment

```bash
cp backend/.env.example backend/.env
# Update MONGODB_URI, JWT secrets, and INITIAL_ADMIN_* credentials
```

### 3. Seed MongoDB & Create Initial Admin

```bash
cd backend
npm run seed
```

### 4. Run Backend & Frontend

```bash
# Terminal 1 — Backend API (http://localhost:5000, Docs: /api/v1/docs)
cd backend && npm run dev

# Terminal 2 — React Storefront (http://localhost:5173)
npm run dev
```

### 5. Verify Tests & Production Build

```bash
# Backend integration & security tests (Vitest + Supertest + mongodb-memory-server)
cd backend && npm test

# Frontend production build
npm run build
```

## Documentation

- [BACKEND_SETUP.md](./BACKEND_SETUP.md) — Environment setup, MongoDB, seeding, optional integrations
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) — Complete `/api/v1` REST endpoints (also live at `/api/v1/docs`)
- [SECURITY.md](./SECURITY.md) — Security architecture, RBAC, CSRF, token rotation, production checklist
"# Bambino_WebApp" 
"# Bambino_WebApp" 
"# Bambino_WepApp" 
