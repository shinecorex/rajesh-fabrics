import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { validateBody } from '../../middleware/validate';
import { notFound, badRequest } from '../../utils/apiError';
import { adjustStock, getLowStockThreshold, LOW_STOCK_SETTING_KEY, DEFAULT_LOW_STOCK_THRESHOLD } from '../../services/inventoryService';
import { audit } from '../../services/audit';

export const inventoryRouter = Router();

// ---------- Overview stats ----------
inventoryRouter.get('/overview', async (_req, res, next) => {
  try {
    const threshold = await getLowStockThreshold();
    const [totalProducts, activeVariants, totalStock, lowStock, outOfStock] = await Promise.all([
      prisma.product.count({ where: { isActive: true } }),
      prisma.productVariant.count({ where: { isActive: true } }),
      prisma.productVariant.aggregate({ _sum: { stock: true } }),
      prisma.productVariant.count({ where: { isActive: true, stock: { gt: 0, lte: threshold } } }),
      prisma.productVariant.count({ where: { isActive: true, stock: { lte: 0 } } }),
    ]);
    res.json({
      totalProducts,
      activeVariants,
      totalStock: Number(totalStock._sum.stock ?? 0),
      lowStockVariants: lowStock,
      outOfStockVariants: outOfStock,
      lowStockThreshold: threshold,
    });
  } catch (e) { next(e); }
});

// ---------- Variant-level stock list ----------
inventoryRouter.get('/variants', async (req, res, next) => {
  try {
    const q = req.query as Record<string, string | undefined>;
    const page = Math.max(1, parseInt(q.page ?? '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(q.pageSize ?? '25', 10) || 25));
    const threshold = await getLowStockThreshold();

    const stockFilter: Prisma.ProductVariantWhereInput =
      q.stock === 'out' ? { stock: { lte: 0 } }
      : q.stock === 'low' ? { stock: { gt: 0, lte: threshold } }
      : q.stock === 'in' ? { stock: { gt: threshold } }
      : {};

    const where: Prisma.ProductVariantWhereInput = {
      ...stockFilter,
      ...(q.search ? {
        OR: [
          { sku: { contains: q.search } },
          { colorName: { contains: q.search } },
          { product: { name: { contains: q.search } } },
        ],
      } : {}),
      ...(q.productId ? { productId: q.productId } : {}),
    };

    const [total, variants] = await Promise.all([
      prisma.productVariant.count({ where }),
      prisma.productVariant.findMany({
        where,
        orderBy: { stock: 'asc' },
        skip: (page - 1) * pageSize, take: pageSize,
        include: {
          product: { select: { id: true, name: true, sku: true, sellingUnit: true, isActive: true } },
          color: { select: { name: true, hexCode: true } },
        },
      }),
    ]);
    res.json({ variants, threshold, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
  } catch (e) { next(e); }
});

// ---------- Adjust stock ----------
inventoryRouter.post('/adjust', validateBody(z.object({
  productId: z.string().min(1),
  variantId: z.string().nullable().optional(),
  delta: z.coerce.number().refine((n) => n !== 0, 'Delta cannot be zero'),
  reason: z.string().trim().min(2).max(200),
  note: z.string().max(1000).optional().nullable(),
})), async (req, res, next) => {
  try {
    const { productId, variantId, delta, reason, note } = req.body;
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw notFound('Product not found');

    const movement = await adjustStock({
      productId, variantId: variantId ?? null, delta, reason, note,
      actorId: req.user!.sub, actorEmail: req.user!.email,
    });
    await audit(req, 'inventory.adjust', 'InventoryMovement', movement.id, { productId, variantId, delta, reason });
    res.status(201).json({ movement });
  } catch (e) { next(e); }
});

// ---------- Movement history ----------
inventoryRouter.get('/movements', async (req, res, next) => {
  try {
    const q = req.query as Record<string, string | undefined>;
    const page = Math.max(1, parseInt(q.page ?? '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(q.pageSize ?? '25', 10) || 25));

    const where: Prisma.InventoryMovementWhereInput = {
      ...(q.productId ? { productId: q.productId } : {}),
      ...(q.variantId ? { variantId: q.variantId } : {}),
    };
    const [total, movements] = await Promise.all([
      prisma.inventoryMovement.count({ where }),
      prisma.inventoryMovement.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize, take: pageSize,
        include: {
          variant: { select: { id: true, sku: true, colorName: true } },
          product: { select: { id: true, name: true, sku: true } },
        },
      }),
    ]);
    res.json({ movements, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
  } catch (e) { next(e); }
});

// ---------- Low-stock threshold setting ----------
inventoryRouter.get('/settings/low-stock', async (_req, res, next) => {
  try {
    res.json({ threshold: await getLowStockThreshold(), default: DEFAULT_LOW_STOCK_THRESHOLD });
  } catch (e) { next(e); }
});

inventoryRouter.put('/settings/low-stock', validateBody(z.object({
  threshold: z.coerce.number().min(0).max(100000),
})), async (req, res, next) => {
  try {
    await prisma.setting.upsert({
      where: { key: LOW_STOCK_SETTING_KEY },
      update: { value: String(req.body.threshold) },
      create: { key: LOW_STOCK_SETTING_KEY, value: String(req.body.threshold) },
    });
    await audit(req, 'settings.update', 'Setting', LOW_STOCK_SETTING_KEY, { threshold: req.body.threshold });
    res.json({ threshold: req.body.threshold });
  } catch (e) { next(e); }
});
