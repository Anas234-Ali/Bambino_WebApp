import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Product } from '../src/models/Product.js';
import { Category } from '../src/models/Category.js';
import { Coupon } from '../src/models/Coupon.js';
import { ROLES, STAFF_PERMISSIONS } from '../src/constants/index.js';

let mongod;
let app;
let adminToken;
let staffToken;
let customerAToken;
let customerBToken;
let customerARefreshCookie;
let createdOrderId;
let testProduct;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  app = createApp();

  // Seed categories & products
  await Category.create({
    id: 'cat-strollers',
    slug: 'baby-strollers',
    name: 'عربات الأطفال',
    nameEn: 'Baby Strollers',
    visible: true,
    order: 1,
  });

  testProduct = await Product.create({
    id: 'prod-test-1',
    slug: 'test-stroller',
    sku: 'TST-001',
    name: 'عربة اختبار فاخرة',
    nameEn: 'Test Luxury Stroller',
    description: 'وصف المنتج',
    categoryId: 'cat-strollers',
    brand: 'Bambino',
    originalPrice: 5000,
    discountedPrice: 4000,
    costPrice: 2800,
    stock: 5,
    visible: true,
    featured: true,
    images: ['/images/products/bambino-05.jpeg'],
    variants: [
      { id: 'v-blk', label: 'أسود', labelEn: 'Black', colorHex: '#111111', price: 4000, stock: 3 },
      { id: 'v-pnk', label: 'وردي', labelEn: 'Pink', colorHex: '#FF1493', price: 4200, stock: 2 },
    ],
  });

  await Coupon.create({
    id: 'cpn-test10',
    name: 'Test 10%',
    code: 'SAVE10',
    discountType: 'percentage',
    discountValue: 10,
    minOrderAmount: 1000,
    maxDiscountAmount: 500,
    active: true,
    combinable: true,
    maxTotalUses: 50,
    maxUsesPerCustomer: 1,
  });

  // Bootstrap admin user directly in DB (never via public register)
  const adminHash = await User.hashPassword('AdminStrong!2026');
  await User.create({
    fullName: 'Super Admin',
    username: 'admin',
    email: 'admin@test.local',
    passwordHash: adminHash,
    role: ROLES.ADMIN,
    permissions: [...STAFF_PERMISSIONS],
    status: 'active',
  });

  // Staff with orders:read only
  const staffHash = await User.hashPassword('StaffStrong!2026');
  await User.create({
    fullName: 'Order Staff',
    username: 'staff1',
    email: 'staff@test.local',
    passwordHash: staffHash,
    role: ROLES.STAFF,
    permissions: ['orders:read'],
    status: 'active',
  });
});

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) await mongod.stop();
});

describe('Health & Security Headers', () => {
  it('returns healthy status with Helmet headers and no X-Powered-By', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database.state).toBe('connected');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-request-id']).toBeTruthy();
  });
});

describe('Authentication & Token Rotation', () => {
  it('registers customer A and forces role=customer even if role=admin is submitted', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Customer One',
      email: 'custA@test.local',
      phone: '01012345678',
      password: 'Password123',
      role: 'admin', // attempted privilege escalation
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('customer');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.accessToken).toBeTruthy();
    customerAToken = res.body.data.accessToken;
    const cookies = res.headers['set-cookie'] || [];
    customerARefreshCookie = cookies.find((c) => c.startsWith('bambino_refresh_token='));
    expect(customerARefreshCookie).toBeTruthy();
  });

  it('registers customer B', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Customer Two',
      email: 'custB@test.local',
      phone: '01112345678',
      password: 'Password123',
    });
    expect(res.status).toBe(201);
    customerBToken = res.body.data.accessToken;
  });

  it('rejects duplicate email registration', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Dup User',
      email: 'custA@test.local',
      password: 'Password123',
    });
    expect(res.status).toBe(409);
  });

  it('returns generic 401 on invalid credentials', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      identifier: 'custA@test.local',
      password: 'WrongPassword!',
    });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('logs in admin and staff accounts', async () => {
    const adminRes = await request(app).post('/api/v1/auth/login').send({
      identifier: 'admin',
      password: 'AdminStrong!2026',
    });
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.user.role).toBe('admin');
    adminToken = adminRes.body.data.accessToken;

    const staffRes = await request(app).post('/api/v1/auth/login').send({
      identifier: 'staff1',
      password: 'StaffStrong!2026',
    });
    expect(staffRes.status).toBe(200);
    expect(staffRes.body.data.user.role).toBe('staff');
    staffToken = staffRes.body.data.accessToken;
  });

  it('rotates refresh token and revokes family on reuse attack', async () => {
    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [customerARefreshCookie]);
    expect(refresh1.status).toBe(200);
    expect(refresh1.body.data.accessToken).toBeTruthy();

    // Replay the old revoked refresh token -> reuse detection!
    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [customerARefreshCookie]);
    expect(replay.status).toBe(401);
    expect(replay.body.code).toBe('REFRESH_REUSED');
  });
});

describe('RBAC Enforcement', () => {
  it('blocks customers from admin dashboard & product creation', async () => {
    const dash = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(dash.status).toBe(403);

    const createProd = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ name: 'Hacker Product', categoryId: 'cat-strollers', originalPrice: 100 });
    expect(createProd.status).toBe(403);
  });

  it('allows staff with orders:read to list orders but denies settings:write and audit logs', async () => {
    const okOrders = await request(app)
      .get('/api/v1/admin/orders')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(okOrders.status).toBe(200);

    const deniedSettings = await request(app)
      .put('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ storeName: 'Hijacked' });
    expect(deniedSettings.status).toBe(403);

    const deniedAudit = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(deniedAudit.status).toBe(403);
  });
});

describe('Products, Categories & Privacy', () => {
  it('hides costPrice from public product listings', async () => {
    const res = await request(app).get('/api/v1/products');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data[0].costPrice).toBeUndefined();
  });

  it('allows admin to create, update, duplicate, and archive a product', async () => {
    const createRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'عربة مضافة من الإدارة',
        nameEn: 'Admin Created Stroller',
        categoryId: 'cat-strollers',
        originalPrice: 3500,
        discountedPrice: 3200,
        costPrice: 2200,
        stock: 10,
      });
    expect(createRes.status).toBe(201);
    const id = createRes.body.data.id;

    const updateRes = await request(app)
      .put(`/api/v1/products/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ stock: 15 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.stock).toBe(15);

    const dupRes = await request(app)
      .post(`/api/v1/products/${id}/duplicate`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dupRes.status).toBe(201);
    expect(dupRes.body.data.visible).toBe(false);

    const archRes = await request(app)
      .delete(`/api/v1/products/${id}?archive=true`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(archRes.status).toBe(200);
    expect(archRes.body.data.archived).toBe(true);
  });

  it('filters products by search query and category safely', async () => {
    const res = await request(app).get('/api/v1/products?q=Luxury&category=cat-strollers');
    expect(res.status).toBe(200);
    expect(res.body.data.some((p) => p.id === 'prod-test-1')).toBe(true);
  });
});

describe('Cart & Wishlist', () => {
  it('syncs guest cart items without duplicates and hydrates server prices', async () => {
    const syncRes = await request(app)
      .post('/api/v1/cart/sync')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        items: [
          { productId: 'prod-test-1', variantId: 'v-blk', quantity: 2, unitPrice: 1 }, // tampered price ignored
        ],
      });
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.data.items).toHaveLength(1);
    expect(syncRes.body.data.items[0].unitPrice).toBe(4000); // authoritative DB price
  });

  it('adds and removes wishlist items', async () => {
    const add = await request(app)
      .post('/api/v1/wishlist')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ productId: 'prod-test-1' });
    expect(add.status).toBe(200);
    expect(add.body.data.productIds).toContain('prod-test-1');

    const del = await request(app)
      .delete('/api/v1/wishlist/prod-test-1')
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(del.status).toBe(200);
    expect(del.body.data.productIds).not.toContain('prod-test-1');
  });
});

describe('Checkout, Coupons, Stock Integrity & IDOR', () => {
  it('validates coupon on the server', async () => {
    const res = await request(app)
      .post('/api/v1/coupons/validate')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        code: 'save10',
        customerPhone: '01012345678',
        items: [{ productId: 'prod-test-1', variantId: 'v-blk', quantity: 2 }],
      });
    expect(res.status).toBe(200);
    expect(res.body.data.valid).toBe(true);
    expect(res.body.data.discountAmount).toBe(500); // capped at maxDiscountAmount=500
  });

  it('creates order with server-calculated pricing, coupon & atomic stock decrement', async () => {
    const idemKey = 'idem-order-key-001';
    const payload = {
      customerName: 'أحمد محمود علي',
      customerPhone: '01012345678',
      customerGovernorate: 'القاهرة',
      customerArea: 'مدينة نصر',
      customerAddress: 'شارع عباس العقاد عمارة 12',
      couponCode: 'SAVE10',
      items: [
        {
          productId: 'prod-test-1',
          variantId: 'v-blk',
          quantity: 2,
          unitPrice: 1, // ignored!
          total: 1, // ignored!
        },
      ],
    };

    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerAToken}`)
      .set('Idempotency-Key', idemKey)
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.data.order.subtotal).toBe(8000);
    expect(res.body.data.order.couponDiscount).toBe(500);
    expect(res.body.data.order.total).toBe(7500);
    expect(res.body.data.order.costTotal).toBeUndefined(); // stripped for customers
    expect(res.body.data.whatsappUrl).toContain('https://wa.me/');
    createdOrderId = res.body.data.order.id;

    // Duplicate submission with same Idempotency-Key returns existing order without double-charging stock
    const dupRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerAToken}`)
      .set('Idempotency-Key', idemKey)
      .send(payload);
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.duplicate).toBe(true);
    expect(dupRes.body.data.order.id).toBe(createdOrderId);

    // Stock decremented from 5 -> 3 (variant v-blk from 3 -> 1)
    const afterProd = await Product.findOne({ id: 'prod-test-1' });
    expect(afterProd.stock).toBe(3);
    expect(afterProd.variants.find((v) => v.id === 'v-blk').stock).toBe(1);
  });

  it('rejects order when requested quantity exceeds available stock', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerBToken}`)
      .send({
        customerName: 'سارة علي',
        customerPhone: '01112345678',
        customerGovernorate: 'الجيزة',
        customerArea: 'الدقي',
        customerAddress: 'شارع مصدق رقم 5',
        items: [{ productId: 'prod-test-1', variantId: 'v-blk', quantity: 5 }],
      });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('INSUFFICIENT_STOCK');
  });

  it('prevents IDOR: Customer B cannot access Customer A order', async () => {
    const res = await request(app)
      .get(`/api/v1/orders/${createdOrderId}`)
      .set('Authorization', `Bearer ${customerBToken}`);
    expect(res.status).toBe(403);

    const ownerRes = await request(app)
      .get(`/api/v1/orders/${createdOrderId}`)
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(ownerRes.status).toBe(200);
    expect(ownerRes.body.data.id).toBe(createdOrderId);
  });

  it('completes order and reflects realized revenue in Admin Dashboard', async () => {
    const patch = await request(app)
      .patch(`/api/v1/orders/${createdOrderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'completed', trackingNumber: 'TRK-99' });
    expect(patch.status).toBe(200);
    expect(patch.body.data.order.status).toBe('completed');
    expect(patch.body.data.order.paymentStatus).toBe('paid');

    const dash = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.summary.totalRevenue).toBe(7500);
    expect(dash.body.data.summary.totalProfit).toBe(7500 - 2800 * 2);
    expect(dash.body.data.summary.completedOrders).toBe(1);
  });

  it('restores stock exactly once when an order is cancelled', async () => {
    const cancel1 = await request(app)
      .patch(`/api/v1/orders/${createdOrderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'cancelled' });
    expect(cancel1.status).toBe(200);
    expect(cancel1.body.data.stockRestored).toBe(true);

    const cancel2 = await request(app)
      .patch(`/api/v1/orders/${createdOrderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'returned' });
    expect(cancel2.status).toBe(200);
    expect(cancel2.body.data.stockRestored).toBe(false); // must NOT double-restore!

    const afterProd = await Product.findOne({ id: 'prod-test-1' });
    expect(afterProd.stock).toBe(5);
  });

  it('rejects unconfigured online payment provider honestly', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerBToken}`)
      .send({
        customerName: 'سارة علي',
        customerPhone: '01112345678',
        customerGovernorate: 'الجيزة',
        customerArea: 'الدقي',
        customerAddress: 'شارع مصدق رقم 5',
        paymentProvider: 'paymob',
        items: [{ productId: 'prod-test-1', variantId: 'v-blk', quantity: 1 }],
      });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('PAYMENT_PROVIDER_NOT_CONFIGURED');
  });
});

describe('Reviews & Audit Logs', () => {
  it('posts a product review and updates product rating', async () => {
    const res = await request(app).post('/api/v1/products/prod-test-1/reviews').send({
      author: 'منى علي',
      rating: 4,
      comment: 'عربة ممتازة وجودتها رائعة جداً!',
    });
    expect(res.status).toBe(201);
    const updated = await Product.findOne({ id: 'prod-test-1' });
    expect(updated.reviewCount).toBe(1);
    expect(updated.rating).toBe(4);
  });

  it('records audit logs accessible to admin', async () => {
    const res = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });
});
