import dotenv from 'dotenv';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const isProd = process.env.NODE_ENV === 'production';

// Require explicit secrets in production; generate ephemeral random secrets ONLY in non-production
// when missing so dev/test runs stay secure without hardcoding static secrets in source code.
function resolveSecret(envKey) {
  const val = process.env[envKey];
  if (val && val.trim().length >= 16) return val.trim();
  if (isProd) {
    throw new Error(`Missing or weak required environment variable: ${envKey} (min 16 chars)`);
  }
  return crypto.randomBytes(32).toString('hex');
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT) || 5000,
  appName: process.env.APP_NAME || 'Bambino Baby Stroller',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  publicStoreUrl: process.env.PUBLIC_STORE_URL || process.env.CLIENT_URL || 'http://localhost:5173',
  publicApiUrl: process.env.PUBLIC_API_URL || `http://localhost:${Number(process.env.PORT) || 5000}`,
  allowedOrigins: (process.env.ALLOWED_ORIGINS || process.env.CLIENT_URL || 'http://localhost:5173')
    .concat(`,${process.env.RENDER_EXTERNAL_URL || ''}`)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/bambino_store',
  jwtAccessSecret: resolveSecret('JWT_ACCESS_SECRET'),
  jwtRefreshSecret: resolveSecret('JWT_REFRESH_SECRET'),
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  cookieSecure: process.env.COOKIE_SECURE === 'true' || isProd,
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'lax',
  cookieDomain: process.env.COOKIE_DOMAIN || undefined,
  csrfSecret: resolveSecret('CSRF_SECRET'),
  guestTokenSecret: resolveSecret('GUEST_TOKEN_SECRET'),
  uploadDriver: process.env.UPLOAD_DRIVER || 'local',
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  maxUploadSizeMb: Math.max(1, Math.min(10, Number(process.env.MAX_UPLOAD_SIZE_MB) || 5)),
  defaultCurrency: process.env.DEFAULT_CURRENCY || 'EGP',
  defaultWhatsappIntl: (process.env.DEFAULT_WHATSAPP_INTL || '201200987780').replace(/\D/g, ''),
  defaultShippingFee: Math.max(0, Number(process.env.DEFAULT_SHIPPING_FEE) || 0),
  freeShippingThreshold: Math.max(0, Number(process.env.FREE_SHIPPING_THRESHOLD) || 0),
  lowStockThreshold: Math.max(1, Number(process.env.LOW_STOCK_THRESHOLD) || 3),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.EMAIL_FROM || 'Bambino Baby Stroller <no-reply@bambino-store.local>',
  },
  whatsappApi: {
    token: process.env.WHATSAPP_API_TOKEN || '',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    version: process.env.WHATSAPP_API_VERSION || 'v21.0',
  },
  payments: {
    paymob: {
      apiKey: process.env.PAYMOB_API_KEY || '',
      hmacSecret: process.env.PAYMOB_HMAC_SECRET || '',
      integrationId: process.env.PAYMOB_INTEGRATION_ID || '',
      iframeId: process.env.PAYMOB_IFRAME_ID || '',
    },
    paytabs: {
      profileId: process.env.PAYTABS_PROFILE_ID || '',
      serverKey: process.env.PAYTABS_SERVER_KEY || '',
    },
  },
};
