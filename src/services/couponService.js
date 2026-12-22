import { formatPrice, normalizePhone } from '../utils/formatters';

function parseDateValue(value, isEnd = false) {
  if (!value) return null;
  const str = String(value).trim();
  if (!str) return null;
  // Support datetime-local ("YYYY-MM-DDTHH:mm") or ISO string
  if (str.includes('T')) {
    const dt = new Date(str);
    return Number.isNaN(dt.getTime()) ? null : dt.getTime();
  }
  // Date-only ("YYYY-MM-DD")
  const [y, m, d] = str.split('-').map(Number);
  if (!y || !m || !d) return null;
  return isEnd
    ? new Date(y, m - 1, d, 23, 59, 59, 999).getTime()
    : new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
}

export function normalizeCouponCode(code = '') {
  return String(code).trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Generate a random unique coupon code not already present in existingCoupons.
 */
export function generateUniqueCouponCode(existingCoupons = [], prefix = 'BMB') {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const taken = new Set(existingCoupons.map((c) => normalizeCouponCode(c.code)));
  for (let attempt = 0; attempt < 30; attempt += 1) {
    let suffix = '';
    for (let i = 0; i < 6; i += 1) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    const candidate = `${prefix}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${prefix}${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

/**
 * Determine a coupon's display status based on active flag, date window, and total usage limit.
 * Returns: 'active' | 'disabled' | 'scheduled' | 'expired' | 'limit_reached'
 */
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
    coupon.maxTotalUses !== '' &&
    Number(coupon.maxTotalUses) > 0 &&
    Number(coupon.usageCount || 0) >= Number(coupon.maxTotalUses)
  ) {
    return 'limit_reached';
  }

  return 'active';
}

/**
 * Centralized coupon validation & discount calculation engine.
 * Single source of truth for Cart, Checkout, and Order Creation.
 */
export function validateAndCalculateCoupon({
  code,
  coupons = [],
  cart = [],
  products = [],
  orders = [],
  customerPhone = '',
  hasOtherDiscounts = false,
  now = new Date(),
}) {
  const normalized = normalizeCouponCode(code);
  if (!normalized) {
    return { valid: false, error: 'الكوبون غير صحيح' };
  }

  const coupon = coupons.find((c) => normalizeCouponCode(c.code) === normalized);
  if (!coupon) {
    return { valid: false, error: 'الكوبون غير صحيح' };
  }

  if (coupon.active === false) {
    return { valid: false, error: 'هذا الكوبون معطّل حالياً' };
  }

  const status = getCouponStatus(coupon, now);
  if (status === 'scheduled') {
    return { valid: false, error: 'الكوبون لم يبدأ بعد' };
  }
  if (status === 'expired') {
    return { valid: false, error: 'انتهت صلاحية الكوبون' };
  }
  if (status === 'limit_reached') {
    return { valid: false, error: 'تم الوصول للحد الأقصى للاستخدام' };
  }

  if (hasOtherDiscounts && coupon.combinable === false) {
    return { valid: false, error: 'هذا الكوبون لا يمكن دمجه مع خصومات أخرى' };
  }

  // Customer-specific checks (normalized Egyptian phone number)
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

  if (cleanedPhone) {
    if (coupon.firstOrderOnly) {
      const hasPreviousOrder = orders.some(
        (o) => o.status !== 'cancelled' && normalizePhone(o.customerPhone) === cleanedPhone
      );
      if (hasPreviousOrder) {
        return { valid: false, error: 'هذا الكوبون مخصص للطلب الأول فقط' };
      }
    }

    if (
      coupon.maxUsesPerCustomer != null &&
      coupon.maxUsesPerCustomer !== '' &&
      Number(coupon.maxUsesPerCustomer) > 0
    ) {
      const usedByCustomer = Number(coupon.customerUsage?.[cleanedPhone] || 0);
      if (usedByCustomer >= Number(coupon.maxUsesPerCustomer)) {
        return { valid: false, error: 'لقد استخدمت هذا الكوبون بالحد المسموح' };
      }
    }
  }

  if (!Array.isArray(cart) || cart.length === 0) {
    return { valid: false, error: 'سلة التسوق فارغة' };
  }

  const hasCategoryFilter =
    Array.isArray(coupon.applicableCategories) && coupon.applicableCategories.length > 0;
  const hasProductFilter =
    Array.isArray(coupon.applicableProducts) && coupon.applicableProducts.length > 0;

  const eligibleItems = cart.filter((item) => {
    if (!hasCategoryFilter && !hasProductFilter) return true;
    const matchProduct = hasProductFilter && coupon.applicableProducts.includes(item.productId);
    const productMeta = products.find((p) => p.id === item.productId);
    const matchCategory =
      hasCategoryFilter &&
      productMeta &&
      coupon.applicableCategories.includes(productMeta.categoryId);
    return matchProduct || matchCategory;
  });

  if (eligibleItems.length === 0) {
    return {
      valid: false,
      error: 'هذا الكوبون غير متاح للمنتجات المختارة',
    };
  }

  const eligibleSubtotal = eligibleItems.reduce(
    (sum, item) => sum + Number(item.unitPrice || 0) * Number(item.quantity || 0),
    0
  );

  const minOrder = Number(coupon.minOrderAmount || 0);
  if (minOrder > 0 && eligibleSubtotal < minOrder) {
    return {
      valid: false,
      error: `الحد الأدنى للطلب غير متحقق (${formatPrice(minOrder)})`,
    };
  }

  const maxOrder = Number(coupon.maxOrderAmount || 0);
  if (maxOrder > 0 && eligibleSubtotal > maxOrder) {
    return {
      valid: false,
      error: `قيمة الطلب تتجاوز الحد الأقصى للكوبون (${formatPrice(maxOrder)})`,
    };
  }

  let discountAmount = 0;
  const value = Number(coupon.discountValue || 0);

  if (coupon.discountType === 'percentage') {
    discountAmount = (eligibleSubtotal * value) / 100;
    const maxCap = Number(coupon.maxDiscountAmount || 0);
    if (maxCap > 0) {
      discountAmount = Math.min(discountAmount, maxCap);
    }
  } else {
    discountAmount = value;
  }

  discountAmount = Math.round(Math.min(Math.max(0, discountAmount), eligibleSubtotal));

  return {
    valid: true,
    error: null,
    coupon,
    eligibleSubtotal,
    eligibleItemCount: eligibleItems.reduce((s, i) => s + Number(i.quantity || 0), 0),
    discountAmount,
  };
}
