import { Router } from 'express';
import { prisma } from '../config/prisma';
import { requireAuth } from '../middleware/auth';
import { notFound } from '../utils/apiError';

export const wishlistRouter = Router();
wishlistRouter.use(requireAuth);

const productSelect = {
  id: true, name: true, slug: true, regularPrice: true, offerPrice: true,
  sellingUnit: true, isActive: true, featured: true,
  images: { orderBy: { sortOrder: 'asc' as const }, take: 1 },
  variants: {
    where: { isActive: true },
    select: { id: true, sku: true, price: true, offerPrice: true, regularPrice: true, stock: true,
      color: { select: { name: true, hexCode: true } } },
  },
};

wishlistRouter.get('/', async (req, res, next) => {
  try {
    const items = await prisma.wishlistItem.findMany({
      where: { userId: req.user!.sub },
      orderBy: { createdAt: 'desc' },
      include: { product: { select: productSelect } },
    });
    res.json({
      items: items
        .filter((i) => i.product.isActive)
        .map((i) => ({
          id: i.id,
          createdAt: i.createdAt,
          product: { ...i.product, price: Number(i.product.offerPrice ?? i.product.regularPrice) },
        })),
    });
  } catch (e) { next(e); }
});

wishlistRouter.post('/', async (req, res, next) => {
  try {
    const productId = String(req.body?.productId ?? '');
    if (!productId) return res.status(400).json({ error: 'productId is required', code: 'VALIDATION' });
    const product = await prisma.product.findFirst({ where: { id: productId, isActive: true } });
    if (!product) throw notFound('Product not found');

    const item = await prisma.wishlistItem.upsert({
      where: { userId_productId: { userId: req.user!.sub, productId } },
      update: {},
      create: { userId: req.user!.sub, productId },
    });
    res.status(201).json({ item });
  } catch (e) { next(e); }
});

wishlistRouter.delete('/:productId', async (req, res, next) => {
  try {
    await prisma.wishlistItem.deleteMany({
      where: { userId: req.user!.sub, productId: req.params.productId },
    });
    res.json({ message: 'Removed from wishlist' });
  } catch (e) { next(e); }
});
