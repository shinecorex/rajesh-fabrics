import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { badRequest } from '../utils/apiError';
import { validateQuantity } from '../utils/quantity';

// ---------- Shop settings ----------
export interface ShopSettings {
  deliveryCharge: number;
  freeDeliveryOver: number | null;
  gstPercent: number;
  codEnabled: boolean;
  currency: string;
}

export async function getShopSettings(): Promise<ShopSettings> {
  const rows = await prisma.setting.findMany({
    where: { key: { in: ['delivery.charge', 'delivery.free_over', 'gst.percent', 'cod.enabled', 'shop.currency'] } },
  });
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const num = (k: string) => {
    const v = map[k];
    const n = v == null ? NaN : Number(v);
    return Number.isFinite(n) ? n : null;
  };
  return {
    deliveryCharge: num('delivery.charge') ?? 0,
    freeDeliveryOver: num('delivery.free_over'),
    gstPercent: num('gst.percent') ?? 0,
    codEnabled: map['cod.enabled'] !== 'false', // enabled unless explicitly disabled
    currency: map['shop.currency'] ?? 'INR',
  };
}

// ---------- Pricing ----------
export function variantUnitPrice(v: { offerPrice: Prisma.Decimal | null; price: Prisma.Decimal; regularPrice: Prisma.Decimal | null }): number {
  return Number(v.offerPrice ?? v.regularPrice ?? v.price);
}
export function productUnitPrice(p: { offerPrice: Prisma.Decimal | null; regularPrice: Prisma.Decimal }): number {
  return Number(p.offerPrice ?? p.regularPrice);
}

// ---------- Cart loading & validation ----------
export interface PricedLine {
  cartItemId: string | null;
  productId: string;
  variantId: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  product: {
    id: string; name: string; slug: string; sku: string;
    sellingUnit: string; minQty: Prisma.Decimal; qtyIncrement: Prisma.Decimal;
    images: { url: string }[];
  };
  variant: {
    id: string; sku: string; colorName: string | null;
    color: { name: string; hexCode: string | null } | null;
    stock: Prisma.Decimal;
  } | null;
}

const cartInclude = {
  product: {
    select: {
      id: true, name: true, slug: true, sku: true, sellingUnit: true, stock: true,
      regularPrice: true, offerPrice: true,
      minQty: true, qtyIncrement: true, isActive: true,
      images: { orderBy: { sortOrder: 'asc' as const }, take: 1, select: { url: true } },
    },
  },
  variant: {
    select: {
      id: true, sku: true, colorName: true, stock: true, isActive: true, price: true, regularPrice: true, offerPrice: true,
      color: { select: { name: true, hexCode: true } },
    },
  },
} as const;

type CartItemRow = Prisma.CartItemGetPayload<{ include: typeof cartInclude }>;

/** Validates a raw cart item row: active product/variant, qty rules, stock. */
export function priceCartItem(row: CartItemRow): PricedLine {
  const { product, variant } = row;
  if (!product.isActive || (variant && !variant.isActive)) {
    throw badRequest('An item in your cart is no longer available', 'CART_ITEM_UNAVAILABLE');
  }
  const qty = Number(row.quantity);
  validateQuantity(
    { sellingUnit: product.sellingUnit, minQty: Number(product.minQty), qtyIncrement: Number(product.qtyIncrement) },
    qty,
  );
  const effectiveStock = variant ? Number(variant.stock) : Number(product.stock);
  if (effectiveStock < qty - 1e-6) {
    throw badRequest(`Insufficient stock for ${product.name}${variant?.colorName ? ` (${variant.colorName})` : ''}`, 'STOCK_INSUFFICIENT');
  }
  const unitPrice = variant ? variantUnitPrice(variant) : productUnitPrice(product);
  return {
    cartItemId: row.id,
    productId: product.id,
    variantId: variant?.id ?? null,
    quantity: qty,
    unitPrice,
    lineTotal: Math.round(qty * unitPrice * 100) / 100,
    product: {
      id: product.id, name: product.name, slug: product.slug, sku: product.sku,
      sellingUnit: product.sellingUnit,
      minQty: product.minQty, qtyIncrement: product.qtyIncrement,
      images: product.images,
    },
    variant: variant
      ? { id: variant.id, sku: variant.sku, colorName: variant.colorName, color: variant.color, stock: variant.stock }
      : null,
  };
}

export async function loadPricedCart(userId: string): Promise<PricedLine[]> {
  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: { items: { include: cartInclude } },
  });
  return (cart?.items ?? []).map(priceCartItem);
}

// ---------- Coupon ----------
export interface CouponCheck {
  coupon: { id: string; code: string; type: string; value: Prisma.Decimal; minOrderAmount: Prisma.Decimal | null; maxDiscount: Prisma.Decimal | null };
  discount: number;
}

export async function validateCoupon(code: string, subtotal: number, userId: string, lines: PricedLine[]): Promise<CouponCheck> {
  const coupon = await prisma.coupon.findUnique({ where: { code: code.trim().toUpperCase() } });
  if (!coupon || !coupon.isActive) throw badRequest('Invalid or expired coupon code', 'COUPON_INVALID');
  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) throw badRequest('This coupon is not active yet', 'COUPON_NOT_STARTED');
  if (coupon.expiresAt && coupon.expiresAt < now) throw badRequest('This coupon has expired', 'COUPON_EXPIRED');
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) throw badRequest('This coupon is fully redeemed', 'COUPON_EXHAUSTED');
  if (coupon.minOrderAmount != null && subtotal < Number(coupon.minOrderAmount)) {
    throw badRequest(`Minimum order of ₹${Number(coupon.minOrderAmount)} required for this coupon`, 'COUPON_MIN_ORDER');
  }
  // Per-user limit: count prior orders using this coupon.
  const priorUse = await prisma.order.count({ where: { userId, couponId: coupon.id } });
  if (priorUse >= coupon.perUserLimit) throw badRequest('You have already used this coupon', 'COUPON_USER_LIMIT');

  // Product/category applicability (JSON arrays of ids).
  const productIds = Array.isArray(coupon.productIds) ? (coupon.productIds as string[]) : null;
  const categoryIds = Array.isArray(coupon.categoryIds) ? (coupon.categoryIds as string[]) : null;
  if (productIds?.length || categoryIds?.length) {
    const productCategory = new Map(lines.map((l) => [l.productId, (l.product as { categoryId?: string }).categoryId]));
    // categoryId isn't selected above; fall back to product lookup when needed.
    let applicable = false;
    for (const l of lines) {
      if (productIds?.includes(l.productId)) { applicable = true; break; }
      if (categoryIds?.length) {
        const catId = productCategory.get(l.productId);
        let resolved = catId;
        if (!resolved) {
          const p = await prisma.product.findUnique({ where: { id: l.productId }, select: { categoryId: true } });
          resolved = p?.categoryId;
        }
        if (resolved && categoryIds.includes(resolved)) { applicable = true; break; }
        // also allow child categories? keep simple: direct match only.
      }
    }
    if (!applicable) throw badRequest('This coupon does not apply to the items in your cart', 'COUPON_NOT_APPLICABLE');
  }

  let discount: number;
  if (coupon.type === 'PERCENT') {
    discount = subtotal * (Number(coupon.value) / 100);
  } else {
    discount = Number(coupon.value);
  }
  if (coupon.maxDiscount != null) discount = Math.min(discount, Number(coupon.maxDiscount));
  discount = Math.min(Math.round(discount * 100) / 100, subtotal);

  return { coupon, discount };
}

// ---------- Totals ----------
export interface Totals {
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  gstAmount: number;
  total: number;
  couponCode: string | null;
}

/** Coupon-aware totals with real userId for per-user limits. */
export async function computeOrderTotals(userId: string, lines: PricedLine[], couponCode?: string | null) {
  const settings = await getShopSettings();
  const subtotal = Math.round(lines.reduce((s, l) => s + l.lineTotal, 0) * 100) / 100;
  let discount = 0;
  let couponId: string | null = null;
  let appliedCode: string | null = null;
  if (couponCode) {
    const check = await validateCoupon(couponCode, subtotal, userId, lines);
    discount = check.discount;
    couponId = check.coupon.id;
    appliedCode = check.coupon.code;
  }
  const taxable = Math.max(0, subtotal - discount);
  const deliveryCharge = settings.freeDeliveryOver != null && subtotal >= settings.freeDeliveryOver
    ? 0
    : settings.deliveryCharge;
  const gstAmount = Math.round(taxable * (settings.gstPercent / 100) * 100) / 100;
  const total = Math.round((taxable + deliveryCharge + gstAmount) * 100) / 100;
  return { settings, subtotal, discount, deliveryCharge, gstAmount, total, couponId, couponCode: appliedCode };
}
