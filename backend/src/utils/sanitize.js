/**
 * Minimal XSS & prototype-pollution sanitization helpers for plain text fields.
 * Never strips legitimate Arabic/English text or punctuation; blocks HTML tags & dangerous keys.
 */
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function stripHtml(value) {
  if (typeof value !== 'string') return value;
  return value.replace(/<[^>]*>/g, '').replace(/javascript:/gi, '').trim();
}

export function sanitizePlainObject(input) {
  if (Array.isArray(input)) {
    return input.map(sanitizePlainObject);
  }
  if (!input || typeof input !== 'object') {
    return input;
  }
  const out = {};
  for (const [key, val] of Object.entries(input)) {
    if (DANGEROUS_KEYS.has(key) || key.startsWith('$') || key.includes('.')) {
      continue;
    }
    out[key] = sanitizePlainObject(val);
  }
  return out;
}

export function sanitizeImageUrl(url = '') {
  const s = String(url || '').trim();
  if (!s) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  if (/^https?:\/\//i.test(s)) return s;
  // Allow safe raster image data URLs only (blocks SVG/HTML XSS payloads)
  if (/^data:image\/(jpeg|jpg|png|webp|avif);base64,/i.test(s)) return s;
  return '';
}

export function isValidSafeUrl(url = '') {
  const s = String(url || '').trim();
  if (!s) return true;
  if (s.startsWith('/') && !s.startsWith('//')) return true;
  return /^https?:\/\//i.test(s);
}
