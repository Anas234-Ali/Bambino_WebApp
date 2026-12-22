import crypto from 'crypto';
import mongoSanitize from 'express-mongo-sanitize';
import { COOKIE_NAMES } from '../constants/index.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { sanitizePlainObject } from '../utils/sanitize.js';
import { safeEqual } from '../utils/formatters.js';

export function attachRequestId(req, res, next) {
  const id = crypto.randomUUID();
  req.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}

export const noSqlSanitize = mongoSanitize({
  replaceWith: '_',
  allowDots: false,
});

export function sanitizeBodyKeys(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizePlainObject(req.body);
  }
  next();
}

export function issueCsrfCookie(res) {
  const token = crypto.randomBytes(24).toString('hex');
  res.cookie(COOKIE_NAMES.CSRF, token, {
    httpOnly: false, // readable by frontend JS for double-submit header
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    domain: env.cookieDomain || undefined,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return token;
}

const CSRF_SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_EXEMPT_PATHS = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/refresh',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
  '/api/v1/orders',
  '/api/v1/coupons/validate',
  '/api/v1/payments/webhook/paymob',
  '/api/v1/payments/webhook/paytabs',
]);

/**
 * Double-submit cookie CSRF protection for cookie-authenticated state-changing endpoints.
 * Pure Bearer-token API clients are unaffected (CSRF only applies to ambient cookies).
 */
export function csrfProtect(req, _res, next) {
  if (CSRF_SAFE_METHODS.has(req.method)) return next();
  const fullPath = String(req.originalUrl || '').split('?')[0];
  if (CSRF_EXEMPT_PATHS.has(fullPath) || CSRF_EXEMPT_PATHS.has(req.path)) return next();

  // If request uses explicit Authorization Bearer header (no ambient cookie reliance), allow.
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) return next();

  // Enforce CSRF only when an auth cookie is present
  const hasAuthCookie = Boolean(req.cookies?.[COOKIE_NAMES.ACCESS] || req.cookies?.[COOKIE_NAMES.REFRESH]);
  if (!hasAuthCookie) return next();

  const cookieToken = req.cookies?.[COOKIE_NAMES.CSRF];
  const headerToken = req.headers['x-csrf-token'];
  if (!cookieToken || !headerToken || !safeEqual(cookieToken, headerToken)) {
    return next(new AppError('Invalid or missing CSRF token.', 403, 'CSRF_INVALID'));
  }
  return next();
}

export function forceHttpsInProd(req, res, next) {
  if (!env.isProd) return next();
  const proto = req.headers['x-forwarded-proto'] || req.protocol;
  if (proto === 'http') {
    return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
  }
  return next();
}
