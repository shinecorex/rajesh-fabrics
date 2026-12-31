import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env, isProd } from './config/env';
import { attachUser } from './middleware/auth';
import { apiLimiter } from './middleware/rateLimit';
import { errorHandler } from './utils/apiError';
import { healthRouter } from './routes/health';
import { authRouter } from './routes/auth';
import { adminAuthRouter } from './routes/adminAuth';
import { usersRouter } from './routes/users';
import { adminRouter } from './routes/admin';
import { storeRouter } from './routes/store';
import { wishlistRouter } from './routes/wishlist';
import { seoRouter } from './routes/seo';
import { cartRouter } from './routes/cart';
import { addressesRouter } from './routes/addresses';
import { ordersRouter } from './routes/orders';
import path from 'path';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet({
    contentSecurityPolicy: isProd ? undefined : false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }));
  app.use(cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(attachUser);
  app.use('/api', apiLimiter);

  app.use('/api', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/admin/auth', adminAuthRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api', storeRouter);
  app.use('/api/wishlist', wishlistRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api/addresses', addressesRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/', seoRouter);

  // Serve uploaded product images.
  app.use('/uploads', express.static(path.resolve(env.UPLOAD_DIR), {
    maxAge: '7d',
    fallthrough: true,
  }));

  // Admin area must never be indexed.
  app.use('/control-panel-secure', (_req, res, next) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  app.use((req, res, next) => {
    // Only API misses are JSON 404s; non-API requests fall through to the
    // SPA static handler registered by index.ts in production.
    if (req.path.startsWith('/api')) return res.status(404).json({ error: 'Not found' });
    next();
  });
  app.use(errorHandler);

  return app;
}
