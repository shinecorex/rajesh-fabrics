import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { badRequest, notFound } from '../utils/apiError';
import { validateQuantity } from '../utils/quantity';

export const LOW_STOCK_SETTING_KEY = 'inventory.low_stock_threshold';
export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export async function getLowStockThreshold(): Promise<number> {
  const row = await prisma.setting.findUnique({ where: { key: LOW_STOCK_SETTING_KEY } });
  const n = row ? Number(row.value) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_LOW_STOCK_THRESHOLD;
}

/**
 * Adjusts stock for a product variant (or a product without variants when
 * variantId is null). Runs in a transaction with a row lock (SELECT ... FOR
 * UPDATE) so concurrent adjustments cannot oversell or lose updates.
 * Stock can never go negative.
 */
export async function adjustStock(params: {
  productId: string;
  variantId?: string | null;
  delta: number; // positive = in, negative = out
  reason: string;
  note?: string;
  actorId?: string;
  actorEmail?: string;
}) {
  const { productId, variantId = null, delta, reason, note, actorId, actorEmail } = params;
  if (!Number.isFinite(delta) || delta === 0) throw badRequest('Delta must be a non-zero number');
  if (!reason?.trim()) throw badRequest('A reason is required for stock adjustments');

  return prisma.$transaction(async (tx) => {
    let stockBefore: Prisma.Decimal;
    let stockAfter: Prisma.Decimal;

    if (variantId) {
      // Lock the variant row.
      const rows = await tx.$queryRaw<{ stock: Prisma.Decimal }[]>`
        SELECT stock FROM ProductVariant WHERE id = ${variantId} FOR UPDATE`;
      if (rows.length === 0) throw notFound('Variant not found');
      stockBefore = rows[0].stock;
      stockAfter = stockBefore.add(delta);
      if (stockAfter.lessThan(0)) {
        throw badRequest(`Insufficient stock: available ${stockBefore.toString()}, cannot remove ${Math.abs(delta)}`, 'NEGATIVE_STOCK');
      }
      await tx.productVariant.update({ where: { id: variantId }, data: { stock: stockAfter } });
    } else {
      const rows = await tx.$queryRaw<{ stock: Prisma.Decimal }[]>`
        SELECT stock FROM Product WHERE id = ${productId} FOR UPDATE`;
      if (rows.length === 0) throw notFound('Product not found');
      // Only allow product-level stock when the product has no variants.
      const variantCount = await tx.productVariant.count({ where: { productId } });
      if (variantCount > 0) {
        throw badRequest('This product has variants — adjust stock per variant instead', 'USE_VARIANT_STOCK');
      }
      stockBefore = rows[0].stock;
      stockAfter = stockBefore.add(delta);
      if (stockAfter.lessThan(0)) {
        throw badRequest(`Insufficient stock: available ${stockBefore.toString()}, cannot remove ${Math.abs(delta)}`, 'NEGATIVE_STOCK');
      }
      await tx.product.update({ where: { id: productId }, data: { stock: stockAfter } });
    }

    return tx.inventoryMovement.create({
      data: {
        variantId,
        productId,
        delta: new Prisma.Decimal(delta),
        stockBefore,
        stockAfter,
        reason: reason.trim(),
        note: note?.trim() || null,
        actorId: actorId ?? null,
        actorEmail: actorEmail ?? null,
      },
    });
  });
}

/** Validates a purchase quantity against product rules (delegates to shared util). */
export function checkPurchaseQuantity(product: {
  sellingUnit: string;
  minQty: Prisma.Decimal;
  qtyIncrement: Prisma.Decimal;
}, qty: number) {
  validateQuantity(
    {
      sellingUnit: product.sellingUnit,
      minQty: Number(product.minQty),
      qtyIncrement: Number(product.qtyIncrement),
    },
    qty,
  );
}
