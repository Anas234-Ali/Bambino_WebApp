import crypto from 'crypto';
import { Customer } from '../models/Customer.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { ROLES } from '../constants/index.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { parsePagination, sendPaginated, sendSuccess } from '../utils/response.js';
import { escapeRegex, normalizePhone, slugify } from '../utils/formatters.js';
import { stripHtml } from '../utils/sanitize.js';
import { getStoreSettings } from '../services/settingsService.js';
import { logAudit } from '../services/auditService.js';

export const getPublicSettings = asyncHandler(async (_req, res) => {
  const settings = await getStoreSettings();
  return sendSuccess(res, {
    storeName: settings.storeName,
    whatsappIntl: settings.whatsappIntl,
    facebookGroupUrl: settings.facebookGroupUrl,
    showroomHours: settings.showroomHours,
    showroomLocation: settings.showroomLocation,
    contactEmail: settings.contactEmail,
    currency: settings.currency,
    currencyLabel: settings.currencyLabel,
    shippingFee: settings.shippingFee,
    freeShippingThreshold: settings.freeShippingThreshold,
    allowGuestCheckout: settings.allowGuestCheckout,
    governorateShippingFees:
      settings.governorateShippingFees instanceof Map
        ? Object.fromEntries(settings.governorateShippingFees.entries())
        : settings.governorateShippingFees || {},
    orderStatuses: settings.orderStatuses,
  });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const settings = await getStoreSettings();
  const body = req.body;

  ['storeName', 'showroomHours', 'showroomLocation', 'currency', 'currencyLabel'].forEach((f) => {
    if (body[f] !== undefined) settings[f] = stripHtml(body[f]);
  });
  if (body.whatsappIntl !== undefined) {
    settings.whatsappIntl = String(body.whatsappIntl).replace(/\D/g, '');
  }
  if (body.facebookGroupUrl !== undefined) settings.facebookGroupUrl = String(body.facebookGroupUrl).trim();
  if (body.contactEmail !== undefined) settings.contactEmail = stripHtml(body.contactEmail);
  if (body.shippingFee !== undefined) settings.shippingFee = Math.max(0, Number(body.shippingFee));
  if (body.freeShippingThreshold !== undefined) {
    settings.freeShippingThreshold = Math.max(0, Number(body.freeShippingThreshold));
  }
  if (body.lowStockThreshold !== undefined) {
    settings.lowStockThreshold = Math.max(1, Number.parseInt(body.lowStockThreshold, 10) || 3);
  }
  if (body.allowGuestCheckout !== undefined) {
    settings.allowGuestCheckout = Boolean(body.allowGuestCheckout);
  }
  if (body.governorateShippingFees !== undefined) {
    settings.governorateShippingFees = body.governorateShippingFees;
  }
  if (body.orderStatuses !== undefined) {
    settings.orderStatuses = body.orderStatuses;
  }

  await settings.save();
  await logAudit({ req, action: 'settings.update', resource: 'StoreSettings', resourceId: 'main' });
  return sendSuccess(res, settings.toJSON(), 'تم حفظ إعدادات المتجر بنجاح.');
});

export const listCustomers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.q || req.query.search) {
    const rx = new RegExp(escapeRegex(String(req.query.q || req.query.search).trim()), 'i');
    filter.$or = [{ name: rx }, { phone: rx }, { email: rx }];
  }
  const customers = await Customer.find(filter).sort({ createdAt: -1 }).limit(500);
  const customerIds = customers.map((c) => c.id);
  const orders = await Order.find({ customerId: { $in: customerIds } }).select('customerId total status createdAt id');

  const statsMap = new Map();
  for (const o of orders) {
    const entry = statsMap.get(o.customerId) || { orderCount: 0, totalSpent: 0 };
    entry.orderCount += 1;
    if (o.status !== 'cancelled' && o.status !== 'returned') {
      entry.totalSpent += Number(o.total || 0);
    }
    statsMap.set(o.customerId, entry);
  }

  const data = customers.map((c) => {
    const st = statsMap.get(c.id) || { orderCount: 0, totalSpent: 0 };
    return { ...c.toJSON(), ...st };
  });

  return sendSuccess(res, data);
});

export const updateCustomer = asyncHandler(async (req, res) => {
  const customer = await Customer.findOne({ id: req.params.id });
  if (!customer) throw new AppError('العميل غير موجود.', 404, 'CUSTOMER_NOT_FOUND');

  if (req.body.name !== undefined) customer.name = stripHtml(req.body.name);
  if (req.body.phone !== undefined) customer.phone = normalizePhone(req.body.phone);
  if (req.body.email !== undefined) customer.email = stripHtml(req.body.email).toLowerCase();
  if (req.body.address !== undefined) customer.address = stripHtml(req.body.address);
  if (req.body.notes !== undefined) customer.notes = stripHtml(req.body.notes);
  if (req.body.status !== undefined && ['active', 'blocked'].includes(req.body.status)) {
    customer.status = req.body.status;
  }

  await customer.save();
  await logAudit({ req, action: 'customer.update', resource: 'Customer', resourceId: customer.id });
  return sendSuccess(res, customer, 'تم تحديث بيانات العميل.');
});

export const mergeCustomers = asyncHandler(async (req, res) => {
  const { primaryId, duplicateId } = req.body;
  if (!primaryId || !duplicateId || primaryId === duplicateId) {
    throw new AppError('يرجى اختيار عميلين مختلفين للدمج.', 400, 'VALIDATION_ERROR');
  }
  const [primary, dup] = await Promise.all([
    Customer.findOne({ id: primaryId }),
    Customer.findOne({ id: duplicateId }),
  ]);
  if (!primary || !dup) throw new AppError('أحد العميلين غير موجود.', 404, 'CUSTOMER_NOT_FOUND');

  await Order.updateMany(
    { customerId: duplicateId },
    { $set: { customerId: primaryId, customerName: primary.name, customerPhone: primary.phone } }
  );
  if (dup.notes) {
    primary.notes = [primary.notes, `[مدمج من ${dup.name}]: ${dup.notes}`].filter(Boolean).join('\n');
    await primary.save();
  }
  await Customer.deleteOne({ id: duplicateId });

  await logAudit({
    req,
    action: 'customer.merge',
    resource: 'Customer',
    resourceId: primaryId,
    metadata: { mergedFrom: duplicateId },
  });
  return sendSuccess(res, primary, `تم دمج ملف "${dup.name}" في ملف "${primary.name}".`);
});

export const deleteCustomer = asyncHandler(async (req, res) => {
  const deleted = await Customer.findOneAndDelete({ id: req.params.id });
  if (!deleted) throw new AppError('العميل غير موجود.', 404, 'CUSTOMER_NOT_FOUND');
  await logAudit({ req, action: 'customer.delete', resource: 'Customer', resourceId: req.params.id });
  return sendSuccess(res, null, 'تم حذف ملف العميل (الطلبات التاريخية محفوظة).');
});

export const listStaff = asyncHandler(async (_req, res) => {
  const users = await User.find({ role: { $in: [ROLES.ADMIN, ROLES.STAFF] } }).sort({ createdAt: -1 });
  return sendSuccess(res, users);
});

export const createStaff = asyncHandler(async (req, res) => {
  const { fullName, username, email, phone, password, permissions } = req.body;
  const exists = await User.exists({ $or: [{ email }, { username }] });
  if (exists) throw new AppError('البريد الإلكتروني أو اسم المستخدم مسجل بالفعل.', 409, 'USER_EXISTS');

  const passwordHash = await User.hashPassword(password);
  const staff = await User.create({
    fullName: stripHtml(fullName),
    username,
    email,
    phone: phone ? normalizePhone(phone) : '',
    passwordHash,
    role: ROLES.STAFF,
    permissions,
    status: 'active',
  });

  await logAudit({ req, action: 'staff.create', resource: 'User', resourceId: staff._id });
  return sendSuccess(res, staff.toJSON(), 'تم إنشاء حساب الموظف بنجاح.', 201);
});

export const updateStaff = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user || user.role === ROLES.CUSTOMER) {
    throw new AppError('حساب الموظف غير موجود.', 404, 'USER_NOT_FOUND');
  }
  if (String(user._id) === String(req.user._id) && req.body.status && req.body.status !== 'active') {
    throw new AppError('لا يمكنك تعطيل حسابك الحالي.', 400, 'SELF_DEACTIVATE');
  }

  if (req.body.fullName !== undefined) user.fullName = stripHtml(req.body.fullName);
  if (req.body.phone !== undefined) user.phone = req.body.phone ? normalizePhone(req.body.phone) : '';
  if (req.body.permissions !== undefined && user.role === ROLES.STAFF) {
    user.permissions = req.body.permissions;
  }
  if (req.body.status !== undefined) user.status = req.body.status;

  await user.save();
  await logAudit({ req, action: 'staff.update', resource: 'User', resourceId: user._id });
  return sendSuccess(res, user.toJSON(), 'تم تحديث بيانات الموظف.');
});

export const listAuditLogs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 40, 100);
  const filter = {};
  if (req.query.action) filter.action = String(req.query.action).trim();
  const [logs, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    AuditLog.countDocuments(filter),
  ]);
  return sendPaginated(res, logs, { page, limit, total });
});

export const exportCatalog = asyncHandler(async (_req, res) => {
  const [categories, products] = await Promise.all([
    Category.find().sort({ order: 1 }),
    Product.find().sort({ createdAt: -1 }),
  ]);
  return sendSuccess(res, {
    exportedAt: new Date().toISOString(),
    version: '1.0',
    categories,
    products,
  });
});

export const importCatalog = asyncHandler(async (req, res) => {
  const { categories, products } = req.body || {};
  if (!Array.isArray(categories) && !Array.isArray(products)) {
    throw new AppError('ملف JSON غير صالح. يجب أن يحتوي على قائمة products أو categories.', 400, 'INVALID_IMPORT');
  }

  let catCount = 0;
  let prodCount = 0;

  if (Array.isArray(categories)) {
    for (const c of categories) {
      if (!c?.id || !c?.name) continue;
      await Category.findOneAndUpdate(
        { id: c.id },
        {
          $set: {
            id: c.id,
            slug: c.slug || slugify(c.nameEn || c.name),
            name: stripHtml(c.name),
            nameEn: stripHtml(c.nameEn || ''),
            description: stripHtml(c.description || ''),
            descriptionEn: stripHtml(c.descriptionEn || ''),
            image: c.image || '',
            visible: c.visible !== false,
            order: Number(c.order || 0),
          },
        },
        { upsert: true }
      );
      catCount += 1;
    }
  }

  if (Array.isArray(products)) {
    for (const p of products) {
      if (!p?.id || !p?.name) continue;
      await Product.findOneAndUpdate(
        { id: p.id },
        {
          $set: {
            id: p.id,
            slug: p.slug || `${slugify(p.nameEn || p.name)}-${crypto.randomBytes(2).toString('hex')}`,
            name: stripHtml(p.name),
            nameEn: stripHtml(p.nameEn || ''),
            description: stripHtml(p.description || ''),
            descriptionEn: stripHtml(p.descriptionEn || ''),
            categoryId: p.categoryId || 'cat-strollers',
            brand: stripHtml(p.brand || 'Bambino'),
            originalPrice: Number(p.originalPrice || 0),
            discountedPrice: Number(p.discountedPrice || 0),
            costPrice: Number(p.costPrice || 0),
            stock: Math.max(0, Number(p.stock || 0)),
            visible: p.visible !== false,
            archived: Boolean(p.archived),
            featured: Boolean(p.featured),
            newArrival: Boolean(p.newArrival),
            specialOffer: Boolean(p.specialOffer),
            images: Array.isArray(p.images) ? p.images : [],
            variants: Array.isArray(p.variants) ? p.variants : [],
          },
        },
        { upsert: true }
      );
      prodCount += 1;
    }
  }

  await logAudit({ req, action: 'catalog.import', resource: 'Catalog', metadata: { catCount, prodCount } });
  return sendSuccess(res, { importedCategories: catCount, importedProducts: prodCount }, 'تم استيراد الكتالوج بنجاح.');
});
