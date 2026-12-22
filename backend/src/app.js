import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { corsMiddleware } from './config/cors.js';
import { getDatabaseStatus } from './config/database.js';
import {
  attachRequestId,
  csrfProtect,
  forceHttpsInProd,
  noSqlSanitize,
  sanitizeBodyKeys,
} from './middleware/security.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { openApiSpec } from './docs/openapi.js';

import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import productRoutes from './routes/productRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import { cartRouter, wishlistRouter } from './routes/cartWishlistRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import couponRoutes from './routes/couponRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import adminRoutes, { paymentRouter, settingsRouter, uploadRouter } from './routes/adminRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(attachRequestId);
  app.use(forceHttpsInProd);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: env.isProd
        ? {
            directives: {
              scriptSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
              connectSrc: ["'self'", 'data:', 'blob:'],
            },
          }
        : false,
    })
  );
  // عرض الفرونت (dist) من نفس السيرفر، قبل CORS
  const distDir = fileURLToPath(new URL('../../dist', import.meta.url));
  const hasDist = fs.existsSync(path.join(distDir, 'index.html'));
  if (hasDist) app.use(compression(), express.static(distDir));

  app.use(corsMiddleware);
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true, limit: '4mb' }));
  app.use(noSqlSanitize);
  app.use(sanitizeBodyKeys);

  if (!env.isTest) {
    app.use(morgan(env.isProd ? 'combined' : 'dev'));
  }

  // Serve validated local uploads (production can swap to CDN/S3)
  app.use('/uploads', express.static(path.resolve(process.cwd(), env.uploadDir), {
    fallthrough: true,
    maxAge: '7d',
  }));

  // Health checks (both root and versioned)
  const healthHandler = (_req, res) => {
    const db = getDatabaseStatus();
    const healthy = db.readyState === 1;
    res.status(healthy ? 200 : 503).json({
      success: healthy,
      service: 'bambino-backend',
      env: env.nodeEnv,
      uptime: Math.round(process.uptime()),
      database: db,
      timestamp: new Date().toISOString(),
    });
  };
  app.get('/health', healthHandler);
  app.get('/api/v1/health', healthHandler);

  // Swagger / OpenAPI Documentation
  app.get('/api/v1/docs.json', (_req, res) => res.json(openApiSpec));
  app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, { customSiteTitle: 'Bambino API Docs' }));

  // Rate limit & CSRF protection for API v1
  app.use('/api/v1', apiLimiter, csrfProtect);

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', userRoutes);
  app.use('/api/v1/products', productRoutes);
  app.use('/api/v1/categories', categoryRoutes);
  app.use('/api/v1/cart', cartRouter);
  app.use('/api/v1/wishlist', wishlistRouter);
  app.use('/api/v1/orders', orderRoutes);
  app.use('/api/v1/coupons', couponRoutes);
  app.use('/api/v1/reviews', reviewRoutes);
  app.use('/api/v1/settings', settingsRouter);
  app.use('/api/v1/payments', paymentRouter);
  app.use('/api/v1/uploads', uploadRouter);
  app.use('/api/v1/admin', adminRoutes);

  // روابط صفحات React
  if (hasDist) {
    app.get(/^\/(?!api\/|uploads\/).*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export default createApp;
