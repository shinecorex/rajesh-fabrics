import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { requireAuth } from '../middleware/auth';
import { badRequest, notFound } from '../utils/apiError';
import { validateQuantity } from '../utils/quantity';
import { loadPricedCart, computeOrderTotals, getShopSettings } from '../services/pricing';
import { audit } from '../services/audit';

export const cartRouter = Router();
cartRouter.use(requireAuth);

const itemSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1).nullish(),
  quantity: z.number().positive(),
});

async function getOrCreateCart(userId: string) {
  return prisma.cart.upsert({ where: { userId }, create: { userId }, update: {} });
}

// GET /api/cart — priced cart for the logged-in user
cartRouter.get('/', async (req, res, next) => {
  try {
    const lines = await loadPricedCart(req.user!.sub);
    const totals = await computeOrderTotals(req.user!.sub, lines, null);
    res.json({ items: lines, totals });
  } catch (e) { next(e); }
});

// GET /api/cart/summary?coupon=CODE — totals incl. coupon/delivery/GST preview
cartRouter.get('/summary', async (req, res, next) => {
  try {
    const lines = await loadPricedCart(req.user!.sub);
    const coupon = typeof req.query.coupon === 'string' && req.query.coupon ? req.query.coupon : null;
    const t = await computeOrderTotals(req.user!.sub, lines, coupon);
    const { settings, couponId: _c, ...rest } = t;
    void settings; void _c;
    res.json(rest);
  } catch (e) { next(e); }
});

// POST /api/cart/items — add (or increment) an item
cartRouter.post('/items', async (req, res, next) => {
  try {
    const body = itemSchema.parse(req.body);
    const cart = await getOrCreateCart(req.user!.sub);

    const product = await prisma.product.findUnique({
      where: { id: body.productId },
      select: { id: true, isActive: true, sellingUnit: true, minQty: true, qtyIncrement: true },
    });
    if (!product?.isActive) throw badRequest('Product not found or inactive', 'PRODUCT_UNAVAILABLE');

    let variant: { id: string; isActive: boolean; stock: unknown } | null = null;
    if (body.variantId) {
      variant = await prisma.productVariant.findFirst({
        where: { id: body.variantId, productId: product.id },
        select: { id: true, isActive: true, stock: true },
      });
      if (!variant?.isActive) throw badRequest('Variant not found or inactive', 'VARIANT_UNAVAILABLE');
    }

    validateQuantity(
      { sellingUnit: product.sellingUnit, minQty: Number(product.minQty), qtyIncrement: Number(product.qtyIncrement) },
      body.quantity,
    );

    const existing = await prisma.cartItem.findFirst({
      where: { cartId: cart.id, productId: product.id, variantId: body.variantId ?? null },
    });
    const newQty = Number(existing?.quantity ?? 0) + body.quantity;
    validateQuantity(
      { sellingUnit: product.sellingUnit, minQty: Number(product.minQty), qtyIncrement: Number(product.qtyIncrement) },
      newQty,
    );

    const item = existing
      ? await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: newQty } })
      : await prisma.cartItem.create({
          data: { cartId: cart.id, productId: product.id, variantId: body.variantId ?? null, quantity: body.quantity },
        });
    void audit(req, 'cart.add', 'CartItem', item.id);
    res.status(201).json({ item });
  } catch (e) { next(e); }
});

// PATCH /api/cart/items/:id — set absolute quantity
cartRouter.patch('/items/:id', async (req, res, next) => {
  try {
    const { quantity } = z.object({ quantity: z.number().positive() }).parse(req.body);
    const item = await prisma.cartItem.findFirst({
      where: { id: req.params.id, cart: { userId: req.user!.sub } },
      include: { product: { select: { isActive: true, sellingUnit: true, minQty: true, qtyIncrement: true } } },
    });
    if (!item) throw notFound('Cart item not found');
    if (!item.product.isActive) throw badRequest('Product no longer available', 'PRODUCT_UNAVAILABLE');
    validateQuantity(
      { sellingUnit: item.product.sellingUnit, minQty: Number(item.product.minQty), qtyIncrement: Number(item.product.qtyIncrement) },
      quantity,
    );
    const updated = await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
    res.json({ item: updated });
  } catch (e) { next(e); }
});

// DELETE /api/cart/items/:id
cartRouter.delete('/items/:id', async (req, res, next) => {
  try {
    const item = await prisma.cartItem.findFirst({ where: { id: req.params.id, cart: { userId: req.user!.sub } } });
    if (!item) throw notFound('Cart item not found');
    await prisma.cartItem.delete({ where: { id: item.id } });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// DELETE /api/cart — clear cart
cartRouter.delete('/', async (req, res, next) => {
  try {
    const cart = await prisma.cart.findUnique({ where: { userId: req.user!.sub } });
    if (cart) await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// POST /api/cart/merge — merge guest cart items after login
cartRouter.post('/merge', async (req, res, next) => {
  try {
    const body = z.object({
      items: z.array(z.object({
        productId: z.string().min(1),
        variantId: z.string().min(1).nullish(),
        quantity: z.number().positive(),
      })).max(100),
    }).parse(req.body);

    const cart = await getOrCreateCart(req.user!.sub);
    let merged = 0;
    for (const it of body.items) {
      const product = await prisma.product.findUnique({
        where: { id: it.productId },
        select: { id: true, isActive: true, sellingUnit: true, minQty: true, qtyIncrement: true },
      });
      if (!product?.isActive) continue; // skip unavailable silently on merge
      const rules = { sellingUnit: product.sellingUnit, minQty: Number(product.minQty), qtyIncrement: Number(product.qtyIncrement) };
      try { validateQuantity(rules, it.quantity); } catch { continue; }

      const existing = await prisma.cartItem.findFirst({
        where: { cartId: cart.id, productId: it.productId, variantId: it.variantId ?? null },
      });
      const newQty = Number(existing?.quantity ?? 0) + it.quantity;
      try { validateQuantity(rules, newQty); } catch { continue; }

      if (existing) {
        await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: newQty } });
      } else {
        await prisma.cartItem.create({ data: { cartId: cart.id, productId: it.productId, variantId: it.variantId ?? null, quantity: it.quantity } });
      }
      merged++;
    }
    const lines = await loadPricedCart(req.user!.sub);
    res.json({ merged, items: lines });
  } catch (e) { next(e); }
});
