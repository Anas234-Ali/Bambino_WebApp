import cors from 'cors';
import { env } from './env.js';
import { AppError } from '../utils/AppError.js';

export const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser requests (curl, server-to-server, mobile apps) with no Origin header
    if (!origin) return callback(null, true);
    if (env.allowedOrigins.includes(origin)) return callback(null, true);
    // In development only, allow any localhost/127.0.0.1 Vite port
    if (!env.isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
      return callback(null, true);
    }
    return callback(new AppError('Origin not allowed by CORS policy.', 403, 'CORS_DENIED'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-CSRF-Token',
    'Idempotency-Key',
    'X-Requested-With',
  ],
  exposedHeaders: ['X-Total-Count', 'X-Request-Id'],
  maxAge: 86400,
};

export const corsMiddleware = cors(corsOptions);
