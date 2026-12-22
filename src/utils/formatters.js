import { BRAND } from './constants';

/**
 * Format currency in Western digits as required by SRS: e.g., 1,500 جنيه
 */
export function formatPrice(amount) {
  const num = Number(amount) || 0;
  return `${num.toLocaleString('en-US', { maximumFractionDigits: 0 })} ${BRAND.currency}`;
}

export function formatNumber(amount) {
  const num = Number(amount) || 0;
  return num.toLocaleString('en-US');
}

export function calcDiscountPercent(originalPrice, discountedPrice) {
  const orig = Number(originalPrice) || 0;
  const disc = Number(discountedPrice) || 0;
  if (!orig || !disc || disc >= orig) return 0;
  return Math.round(((orig - disc) / orig) * 100);
}

export function formatDateArabic(isoString) {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString('ar-EG-u-nu-latn', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return isoString;
  }
}

export function formatDateTimeArabic(isoString) {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    return d.toLocaleString('ar-EG-u-nu-latn', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export function timeAgoArabic(isoString) {
  if (!isoString) return '';
  const diffSec = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
  if (diffSec < 60) return 'الآن';
  if (diffSec < 3600) return `منذ ${Math.floor(diffSec / 60)} دقيقة`;
  if (diffSec < 86400) return `منذ ${Math.floor(diffSec / 3600)} ساعة`;
  return `منذ ${Math.floor(diffSec / 86400)} يوم`;
}

export function generateOrderId() {
  const now = new Date();
  const yr = String(now.getFullYear()).slice(-2);
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const dy = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `BMB-${yr}${mo}${dy}-${rand}`;
}

export function normalizePhone(phone = '') {
  let digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('20') && digits.length === 12) {
    digits = `0${digits.slice(2)}`;
  }
  return digits;
}

export function isValidEgyptianPhone(phone = '') {
  const cleaned = normalizePhone(phone);
  return /^01[0125]\d{8}$/.test(cleaned);
}

/**
 * Validate full name: at least 2 words, Arabic or English letters only (no numbers).
 */
export function isValidFullName(name = '') {
  const cleaned = String(name).trim().replace(/\s+/g, ' ');
  if (!cleaned) return { valid: false, error: 'يرجى إدخال الاسم بالكامل' };
  if (/\d/.test(cleaned)) {
    return { valid: false, error: 'الاسم يجب ألا يحتوي على أرقام' };
  }
  const words = cleaned.split(' ').filter((w) => w.length >= 2);
  if (words.length < 2) {
    return { valid: false, error: 'يرجى إدخال الاسم الثنائي أو الثلاثي على الأقل' };
  }
  if (!/^[\u0600-\u06FFa-zA-Z\s'-]+$/.test(cleaned)) {
    return { valid: false, error: 'يرجى إدخال حروف عربية أو إنجليزية فقط' };
  }
  return { valid: true, value: cleaned };
}

export function getEffectivePrice(product, variant = null) {
  if (variant && variant.price != null && variant.price > 0) {
    return Number(variant.price);
  }
  if (product?.discountedPrice && Number(product.discountedPrice) > 0 && Number(product.discountedPrice) < Number(product.originalPrice)) {
    return Number(product.discountedPrice);
  }
  return Number(product?.originalPrice || 0);
}
