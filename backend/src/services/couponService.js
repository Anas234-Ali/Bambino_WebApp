import { Coupon } from '../models/Coupon.js';
import { Order } from '../models/Order.js';
import { normalizeCouponCode, normalizePhone } from '../utils/formatters.js';

function parseDateValue(value, isEnd = false) {
  if (!value) return null;
  const str = String(value).trim();
  if (!str) return null;
  if (str.includes('T')) {
    const dt = new Date(str);
    return Number.isNaN(dt.getTime()) ? null : dt.getTime();
  }
  const [y, m, d] = str.split('-').map(Number);
  if (!y || !m || !d) return null;
  return isEnd
    ? new Date(y, m - 1, d, 23, 59, 59, 999).getTime()
    : new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
}

export function getCouponStatus(coupon, now = new Date()) {
  if (!coupon) return 'disabled';
  if (coupon.active === false) return 'disabled';

  const nowTs = now.getTime();
  const startTs = parseDateValue(coupon.startDate, false);
  if (startTs != null && nowTs < startTs) return 'scheduled';

  const endTs = parseDateValue(coupon.expirationDate, true);
  if (endTs != null && nowTs > endTs) return 'expired';

  if (
    coupon.maxTotalUses != null &&
    Number(coupon.maxTotalUses) > 0 &&
    Number(coupon.usageCount || 0) >= Number(coupon.maxTotalUses)
  ) {
    return 'limit_reached';
  }
  return 'active';
}

function getCustomerUsageCount(coupon, cleanedPhone) {
  if (!cleanedPhone || !coupon?.customerUsage) return 0;
  if (coupon.customerUsage instanceof Map) {
    return Number(coupon.customerUsage.get(cleanedPhone) || 0);
  }
  return Number(coupon.customerUsage[cleanedPhone] || 0);
}

/**
 * Authoritative server-side coupon validation and discount calculator.
 * Expects `normalizedItems` with server-verified unitPrice, quantity, productId, categoryId.
 */
export async function validateCouponForOrder({
  code,
  normalizedItems = [],
  customerPhone = '',
  customerUserId = null,
  hasOtherDiscounts = false,
  session = null,
}) {
  const normalized = normalizeCouponCode(code);
  if (!normalized) return { valid: false, error: 'الكوبون غير صحيح' };

  const query = Coupon.findOne({ code: normalized });
  if (session) query.session(session);
  const coupon = await query;

  if (!coupon) return { valid: false, error: 'الكوبون غير صحيح' };
  if (coupon.active === false) return { valid: false, error: 'هذا الكوبون معطّل حالياً' };

  const status = getCouponStatus(coupon);
  if (status === 'scheduled') return { valid: false, error: 'الكوبون لم يبدأ بعد' };
  if (status === 'expired') return { valid: false, error: 'انتهت صلاحية الكوبون' };
  if (status === 'limit_reached') return { valid: false, error: 'تم الوصول للحد الأقصى للاستخدام' };

  if (hasOtherDiscounts && coupon.combinable === false) {
    return { valid: false, error: 'هذا الكوبون لا يمكن دمجه مع خصومات أخرى' };
  }

  const cleanedPhone = normalizePhone(customerPhone);
  const allowedList = Array.isArray(coupon.allowedCustomers)
    ? coupon.allowedCustomers.map((p) => normalizePhone(p)).filter(Boolean)
    : [];

  if (allowedList.length > 0) {
    if (!cleanedPhone) {
      return { valid: false, error: 'يرجى إدخال رقم الموبايل أولاً للتحقق من صلاحية الكوبون' };
    }
    if (!allowedList.includes(cleanedPhone)) {
      return { valid: false, error: 'هذا الكوبون غير متاح لهذا العميل' };
    }
  }

  if (coupon.firstOrderOnly && (cleanedPhone || customerUserId)) {
    const conds = [];
    if (cleanedPhone) conds.push({ customerPhone: cleanedPhone });
    if (customerUserId) conds.push({ customerUserId });
    const ordQuery = Order.exists({
      status: { $nin: ['cancelled', 'returned'] },
      $or: conds,
    });
    if (session) ordQuery.session(session);
    const hasPrev = await ordQuery;
    if (hasPrev) {
      return { valid: false, error: 'هذا الكوبون مخصص للطلب الأول فقط' };
    }
  }

  if (cleanedPhone && coupon.maxUsesPerCustomer != null && Number(coupon.maxUsesPerCustomer) > 0) {
    const used = getCustomerUsageCount(coupon, cleanedPhone);
    if (used >= Number(coupon.maxUsesPerCustomer)) {
      return { valid: false, error: 'لقد استخدمت هذا الكوبون بالحد المسموح' };
    }
  }

  if (!Array.isArray(normalizedItems) || normalizedItems.length === 0) {
    return { valid: false, error: 'سلة التسوق فارغة' };
  }

  const hasCatFilter = Array.isArray(coupon.applicableCategories) && coupon.applicableCategories.length > 0;
  const hasProdFilter = Array.isArray(coupon.applicableProducts) && coupon.applicableProducts.length > 0;

  const eligibleItems = normalizedItems.filter((item) => {
    if (!hasCatFilter && !hasProdFilter) return true;
    const matchProd = hasProdFilter && coupon.applicableProducts.includes(item.productId);
    const matchCat = hasCatFilter && item.categoryId && coupon.applicableCategories.includes(item.categoryId);
    return matchProd || matchCat;
  });

  if (eligibleItems.length === 0) {
    return { valid: false, error: 'هذا الكوبون غير متاح للمنتجات المختارة' };
  }

  const eligibleSubtotal = eligibleItems.reduce(
    (sum, item) => sum + Number(item.unitPrice) * Number(item.quantity),
    0
  );

  const minOrder = Number(coupon.minOrderAmount || 0);
  if (minOrder > 0 && eligibleSubtotal < minOrder) {
    return {
      valid: false,
      error: `الحد الأدنى للطلب غير متحقق (${minOrder.toLocaleString('en-US')} جنيه)`,
    };
  }

  const maxOrder = Number(coupon.maxOrderAmount || 0);
  if (maxOrder > 0 && eligibleSubtotal > maxOrder) {
    return {
      valid: false,
      error: `قيمة الطلب تتجاوز الحد الأقصى للكوبون (${maxOrder.toLocaleString('en-US')} جنيه)`,
    };
  }

  let discountAmount = 0;
  if (coupon.discountType === 'percentage') {
    discountAmount = (eligibleSubtotal * Number(coupon.discountValue || 0)) / 100;
    const maxCap = Number(coupon.maxDiscountAmount || 0);
    if (maxCap > 0) discountAmount = Math.min(discountAmount, maxCap);
  } else {
    discountAmount = Number(coupon.discountValue || 0);
  }

  discountAmount = Math.round(Math.min(Math.max(0, discountAmount), eligibleSubtotal));

  return {
    valid: true,
    error: null,
    coupon,
    eligibleSubtotal,
    discountAmount,
  };
}

export async function recordCouponUsage({
  coupon,
  orderId,
  customerPhone,
  customerName,
  discountAmount,
  orderTotal,
  session = null,
}) {
  const cleanedPhone = normalizePhone(customerPhone);
  const update = {
    $inc: { usageCount: 1 },
    $push: {
      usageHistory: {
        $each: [
          {
            orderId,
            customerPhone: cleanedPhone,
            customerName,
            usedAt: new Date(),
            discountAmount,
            orderTotal,
            restored: false,
          },
        ],
        $position: 0,
      },
    },
  };
  if (cleanedPhone) {
    update.$inc[`customerUsage.${cleanedPhone}`] = 1;
  }

  const opts = { new: true };
  if (session) opts.session = session;

  // Guard against race condition exceeding maxTotalUses
  const filter = {
    _id: coupon._id,
    'usageHistory.orderId': { $ne: orderId },
  };
  if (coupon.maxTotalUses != null && Number(coupon.maxTotalUses) > 0) {
    filter.usageCount = { $lt: Number(coupon.maxTotalUses) };
  }

  const updated = await Coupon.findOneAndUpdate(filter, update, opts);
  if (!updated) {
    throw new Error('Coupon usage limit reached or already recorded.');
  }
  return updated;
}

export async function restoreCouponUsageForOrder(order) {
  if (!order?.couponCode || order.couponUsageRestored) return null;
  const code = normalizeCouponCode(order.couponCode);
  const cleanedPhone = normalizePhone(order.customerPhone);
  const coupon = await Coupon.findOne({ code });
  if (!coupon) return null;

  coupon.usageCount = Math.max(0, Number(coupon.usageCount || 0) - 1);
  if (cleanedPhone && coupon.customerUsage instanceof Map) {
    const prev = Number(coupon.customerUsage.get(cleanedPhone) || 0);
    if (prev > 0) coupon.customerUsage.set(cleanedPhone, prev - 1);
  }
  if (Array.isArray(coupon.usageHistory)) {
    coupon.usageHistory = coupon.usageHistory.map((h) =>
      h.orderId === order.id ? { ...(h.toObject ? h.toObject() : h), restored: true } : h
    );
  }
  await coupon.save();
  return coupon;
}
