import crypto from 'crypto';
import { Coupon } from '../models/Coupon.js';
import { Product } from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { getEffectivePrice, normalizeCouponCode, normalizePhone } from '../utils/formatters.js';
import { stripHtml } from '../utils/sanitize.js';
import { validateCouponForOrder } from '../services/couponService.js';
import { logAudit } from '../services/auditService.js';

export const validateCoupon = asyncHandler(async (req, res) => {
  const { code, customerPhone, items } = req.body;
  const productIds = [...new Set(items.map((i) => i.productId))];
  const dbProducts = await Product.find({ id: { $in: productIds }, visible: true, archived: { $ne: true } });
  const prodMap = new Map(dbProducts.map((p) => [p.id, p]));

  const normalizedItems = [];
  let productDiscountTotal = 0;
  for (const item of items) {
    const prod = prodMap.get(item.productId);
    if (!prod) continue;
    const variant = item.variantId ? (prod.variants || []).find((v) => v.id === item.variantId) : null;
    const unitPrice = getEffectivePrice(prod, variant);
    const originalPrice = Math.max(Number(prod.originalPrice || unitPrice), unitPrice);
    productDiscountTotal += Math.max(0, originalPrice - unitPrice) * item.quantity;
    normalizedItems.push({
      productId: prod.id,
      categoryId: prod.categoryId,
      quantity: item.quantity,
      unitPrice,
      originalPrice,
    });
  }

  const evalRes = await validateCouponForOrder({
    code,
    normalizedItems,
    customerPhone: customerPhone || req.user?.phone || '',
    customerUserId: req.user?._id || null,
    hasOtherDiscounts: productDiscountTotal > 0,
  });

  if (!evalRes.valid) {
    return sendSuccess(res, { valid: false, error: evalRes.error, discountAmount: 0 }, evalRes.error);
  }

  return sendSuccess(res, {
    valid: true,
    error: null,
    code: evalRes.coupon.code,
    name: evalRes.coupon.name,
    discountType: evalRes.coupon.discountType,
    discountValue: evalRes.coupon.discountValue,
    eligibleSubtotal: evalRes.eligibleSubtotal,
    discountAmount: evalRes.discountAmount,
  });
});

export const listCoupons = asyncHandler(async (_req, res) => {
  const coupons = await Coupon.find().sort({ createdAt: -1 });
  return sendSuccess(res, coupons);
});

export const createCoupon = asyncHandler(async (req, res) => {
  const body = req.body;
  const code = normalizeCouponCode(body.code);
  const exists = await Coupon.exists({ code });
  if (exists) {
    throw new AppError('يوجد كوبون آخر بنفس الكود بالفعل.', 409, 'COUPON_EXISTS');
  }

  const allowedCustomers = (body.allowedCustomers || []).map(normalizePhone).filter(Boolean);
  const coupon = await Coupon.create({
    ...body,
    id: `cpn-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    name: stripHtml(body.name),
    description: stripHtml(body.description || ''),
    code,
    allowedCustomers,
    usageCount: 0,
    customerUsage: {},
    usageHistory: [],
  });

  await logAudit({ req, action: 'coupon.create', resource: 'Coupon', resourceId: coupon.id });
  return sendSuccess(res, coupon, `تم إنشاء الكوبون ${code} بنجاح.`, 201);
});

export const updateCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findOne({ id: req.params.id });
  if (!coupon) throw new AppError('الكوبون غير موجود.', 404, 'COUPON_NOT_FOUND');

  const body = req.body;
  if (body.code !== undefined) {
    const nextCode = normalizeCouponCode(body.code);
    const conflict = await Coupon.exists({ code: nextCode, id: { $ne: coupon.id } });
    if (conflict) throw new AppError('يوجد كوبون آخر بنفس الكود بالفعل.', 409, 'COUPON_EXISTS');
    coupon.code = nextCode;
  }

  const assignFields = [
    'discountType',
    'discountValue',
    'minOrderAmount',
    'maxOrderAmount',
    'maxDiscountAmount',
    'startDate',
    'expirationDate',
    'active',
    'visibility',
    'combinable',
    'maxTotalUses',
    'maxUsesPerCustomer',
    'firstOrderOnly',
    'applicableCategories',
    'applicableProducts',
  ];
  assignFields.forEach((f) => {
    if (body[f] !== undefined) coupon[f] = body[f];
  });
  if (body.name !== undefined) coupon.name = stripHtml(body.name);
  if (body.description !== undefined) coupon.description = stripHtml(body.description);
  if (body.allowedCustomers !== undefined) {
    coupon.allowedCustomers = body.allowedCustomers.map(normalizePhone).filter(Boolean);
  }

  await coupon.save();
  await logAudit({ req, action: 'coupon.update', resource: 'Coupon', resourceId: coupon.id });
  return sendSuccess(res, coupon, 'تم تحديث الكوبون.');
});

export const toggleCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findOne({ id: req.params.id });
  if (!coupon) throw new AppError('الكوبون غير موجود.', 404, 'COUPON_NOT_FOUND');
  coupon.active = !coupon.active;
  await coupon.save();
  return sendSuccess(res, coupon, 'تم تحديث حالة تفعيل الكوبون.');
});

export const resetCouponUsage = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findOne({ id: req.params.id });
  if (!coupon) throw new AppError('الكوبون غير موجود.', 404, 'COUPON_NOT_FOUND');
  coupon.usageCount = 0;
  coupon.customerUsage = new Map();
  coupon.usageHistory = [];
  await coupon.save();
  await logAudit({ req, action: 'coupon.reset_usage', resource: 'Coupon', resourceId: coupon.id });
  return sendSuccess(res, coupon, 'تمت إعادة تعيين عدّاد استخدام الكوبون.');
});

export const deleteCoupon = asyncHandler(async (req, res) => {
  const deleted = await Coupon.findOneAndDelete({ id: req.params.id });
  if (!deleted) throw new AppError('الكوبون غير موجود.', 404, 'COUPON_NOT_FOUND');
  await logAudit({ req, action: 'coupon.delete', resource: 'Coupon', resourceId: req.params.id });
  return sendSuccess(res, null, 'تم حذف الكوبون.');
});
