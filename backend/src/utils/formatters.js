import crypto from 'crypto';

export function normalizePhone(phone = '') {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('0020') && digits.length === 14) {
    digits = `0${digits.slice(4)}`;
  } else if (digits.startsWith('20') && digits.length === 12) {
    digits = `0${digits.slice(2)}`;
  }
  return digits;
}

export function isValidEgyptianPhone(phone = '') {
  return /^01[0125]\d{8}$/.test(normalizePhone(phone));
}

export function formatEgyptianIntl(phone = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('20') && digits.length === 12) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `20${digits.slice(1)}`;
  if (digits.startsWith('0')) return `2${digits}`;
  return digits;
}

export function normalizeCouponCode(code = '') {
  return String(code || '').trim().toUpperCase().replace(/\s+/g, '');
}

export function slugify(text = '') {
  const clean = String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return clean || `item-${crypto.randomBytes(3).toString('hex')}`;
}

export function generateOrderNumber() {
  const now = new Date();
  const yr = String(now.getFullYear()).slice(-2);
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const dy = String(now.getDate()).padStart(2, '0');
  const rand = crypto.randomInt(1000, 9999);
  const suffix = crypto.randomBytes(1).toString('hex').toUpperCase();
  return `BMB-${yr}${mo}${dy}-${rand}${suffix}`;
}

export function getEffectivePrice(product, variant = null) {
  const orig = Number(product?.originalPrice || 0);
  const disc = Number(product?.discountedPrice || 0);
  if (disc > 0 && disc < orig) return disc;
  return orig;
}

export function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export function escapeRegex(str = '') {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
