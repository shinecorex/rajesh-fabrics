import { Router } from 'express';
import { prisma } from '../config/prisma';

export const healthRouter = Router();

healthRouter.get('/health', async (_req, res) => {
  let db = 'down';
  try {
    await prisma.$queryRaw`SELECT 1`;
    db = 'up';
  } catch {
    db = 'down';
  }
  res.status(db === 'up' ? 200 : 503).json({
    status: db === 'up' ? 'ok' : 'degraded',
    database: db,
    timestamp: new Date().toISOString(),
  });
});
