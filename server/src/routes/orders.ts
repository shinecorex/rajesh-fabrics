import { Router } from 'express';
import { z } from 'zod';
import { randomBytes } from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { requireAuth } from '../middleware/auth';
import { badRequest, notFound } from '../utils/apiError';
import { loadPricedCart, computeOrderTotals } from '../services/pricing';
import { audit } from '../services/audit';

export const ordersRouter = Router();
ordersRouter.use(requireAuth);

const orderInclude = {
  items: {
    include: {
      product: { select: { slug: true, images: { orderBy: { sortOrder: 'asc' as const }, take: 1, select: { url: true } } } },
      variant: { select: { colorName: true, color: { select: { name: true, hexCode: true } } } },
    },
  },
  address: true,
  payments: { orderBy: { createdAt: 'desc' as const } },
  coupon: { select: { code: true } },
} as const;

function genOrderNumber() {
  return `RF-${Date.now().toString(36).toUpperCase()}${randomBytes(2).toString('hex').toUpperCase()}`;
}

// POST /api/orders — create order (COD only until Phase 5)
ordersRouter.post('/', async (req, res, next) => {
  try {
    const body = z.object({
      addressId: z.string().min(1),
      paymentMethod: z.enum(['COD']),
      couponCode: z.string().max(40).optional(),
      idempotencyKey: z.string().min(8).max(80),
      note: z.string().max(500).optional(),
    }).parse(req.body);
    const userId = req.user!.sub;

    // Duplicate submission guard
    const existing = await prisma.order.findUnique({ where: { idempotencyKey: body.idempotencyKey }, include: orderInclude });
    if (existing) {
      if (existing.userId !== userId) throw badRequest('Invalid request', 'IDEMPOTENCY_CONFLICT');
      res.json({ order: existing, duplicate: true });
      return;
    }

    const lines = await loadPricedCart(userId);
    if (lines.length === 0) throw badRequest('Your cart is empty', 'CART_EMPTY');

    const address = await prisma.address.findFirst({ where: { id: body.addressId, userId } });
    if (!address) throw notFound('Delivery address not found');

    const t = await computeOrderTotals(userId, lines, body.couponCode ?? null);
    if (!t.settings.codEnabled) throw badRequest('Cash on Delivery is currently unavailable', 'COD_DISABLED');

    const order = await prisma.$transaction(async (tx) => {
      // Lock & decrement stock for each line.
      for (const l of lines) {
        const qty = new Prisma.Decimal(l.quantity);
        if (l.variantId) {
          const r = await tx.$executeRaw`UPDATE ProductVariant SET stock = stock - ${qty} WHERE id = ${l.variantId} AND stock >= ${qty}`;
          if (r === 0) throw badRequest(`Insufficient stock for ${l.product.name}`, 'STOCK_INSUFFICIENT');
        } else {
          const r = await tx.$executeRaw`UPDATE Product SET stock = stock - ${qty} WHERE id = ${l.productId} AND stock >= ${qty}`;
          if (r === 0) throw badRequest(`Insufficient stock for ${l.product.name}`, 'STOCK_INSUFFICIENT');
        }
        // Keep product-level aggregate in sync when variant stock exists too.
        if (l.variantId) {
          await tx.$executeRaw`UPDATE Product SET stock = stock - ${qty} WHERE id = ${l.productId} AND stock >= ${qty}`;
        }
      }

      const order = await tx.order.create({
        data: {
          orderNumber: genOrderNumber(),
          userId,
          addressId: address.id,
          status: 'PLACED',
          paymentStatus: 'PENDING', // COD: placed, not paid
          paymentMethod: 'COD',
          subtotal: t.subtotal,
          discount: t.discount,
          deliveryCharge: t.deliveryCharge,
          gstAmount: t.gstAmount,
          totalAmount: t.total,
          couponId: t.couponId,
          couponCode: t.couponCode,
          notes: body.note ?? null,
          idempotencyKey: body.idempotencyKey,
          items: {
            create: lines.map((l) => ({
              productId: l.productId,
              variantId: l.variantId,
              productName: l.product.name,
              sku: l.variant?.sku ?? l.product.sku,
              colorName: l.variant?.color?.name ?? l.variant?.colorName ?? null,
              quantity: l.quantity,
              unitPrice: l.unitPrice,
              totalPrice: l.lineTotal,
            })),
          },
          payments: {
            create: { method: 'COD', amount: t.total, status: 'PENDING' },
          },
        },
        include: orderInclude,
      });

      if (t.couponId) {
        await tx.coupon.update({ where: { id: t.couponId }, data: { usedCount: { increment: 1 } } });
      }
      const cart = await tx.cart.findUnique({ where: { userId } });
      if (cart) await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      return order;
    });

    void audit(req, 'order.create', 'Order', order.id);
    res.status(201).json({ order });
  } catch (e) {
    // Unique constraint on idempotencyKey raced — return the winner.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      const body = req.body as { idempotencyKey?: string };
      const winner = body.idempotencyKey
        ? await prisma.order.findUnique({ where: { idempotencyKey: body.idempotencyKey }, include: orderInclude })
        : null;
      if (winner) { res.json({ order: winner, duplicate: true }); return; }
    }
    next(e);
  }
});

// GET /api/orders — order history
ordersRouter.get('/', async (req, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      where: { userId: req.user!.sub },
      orderBy: { createdAt: 'desc' },
      include: { items: { select: { id: true } }, address: { select: { city: true, state: true } }, payments: { select: { status: true } } },
    });
    res.json({
      orders: orders.map((o) => ({
        id: o.id, orderNumber: o.orderNumber, status: o.status, paymentStatus: o.paymentStatus,
        paymentMethod: o.paymentMethod, totalAmount: o.totalAmount, itemCount: o.items.length,
        city: o.address.city, state: o.address.state, createdAt: o.createdAt,
      })),
    });
  } catch (e) { next(e); }
});

// GET /api/orders/:idOrNumber — detail (ownership enforced)
ordersRouter.get('/:idOrNumber', async (req, res, next) => {
  try {
    const ref = req.params.idOrNumber;
    const order = await prisma.order.findFirst({
      where: { userId: req.user!.sub, OR: [{ id: ref }, { orderNumber: ref }] },
      include: orderInclude,
    });
    if (!order) throw notFound('Order not found');
    res.json({ order });
  } catch (e) { next(e); }
});
