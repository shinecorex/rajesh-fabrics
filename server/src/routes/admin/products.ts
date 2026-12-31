import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { validateBody } from '../../middleware/validate';
import { notFound, badRequest, conflict } from '../../utils/apiError';
import { slugify } from '../../utils/slug';
import { validateQuantityRules } from '../../utils/quantity';
import { audit } from '../../services/audit';

export const productsRouter = Router();

const price = z.coerce.number().min(0, 'Price cannot be negative');
const decimalQty = z.coerce.number().min(0);

const variantSchema = z.object({
  id: z.string().optional(), // present = update existing
  colorId: z.string().nullable().optional(),
  colorName: z.string().trim().max(80).nullable().optional(),
  sku: z.string().trim().min(1).max(80),
  price,
  regularPrice: price.nullable().optional(),
  offerPrice: price.nullable().optional(),
  stock: decimalQty.default(0),
  isActive: z.coerce.boolean().default(true),
});

const productSchema = z.object({
  name: z.string().trim().min(2).max(200),
  slug: z.string().trim().max(220).optional(),
  description: z.string().max(10000).optional().nullable(),
  categoryId: z.string().min(1, 'Category is required'),
  material: z.string().trim().max(120).optional().nullable(),
  fabricWidth: z.string().trim().max(60).optional().nullable(),
  gsm: z.coerce.number().int().min(1).max(2000).optional().nullable(),
  washCare: z.string().max(2000).optional().nullable(),
  sellingUnit: z.enum(['METRE', 'PIECE']).default('METRE'),
  minQty: decimalQty.refine((n) => n > 0, 'Minimum quantity must be > 0').default(1),
  qtyIncrement: decimalQty.refine((n) => n > 0, 'Quantity increment must be > 0').default(1),
  sku: z.string().trim().min(1).max(80),
  regularPrice: price,
  offerPrice: price.nullable().optional(),
  stock: decimalQty.default(0),
  isActive: z.coerce.boolean().default(true),
  featured: z.coerce.boolean().default(false),
  variants: z.array(variantSchema).max(200).optional(),
});

const productInclude = {
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: { sortOrder: 'asc' as const } },
  variants: {
    orderBy: { createdAt: 'asc' as const },
    include: { color: { select: { id: true, name: true, hexCode: true } } },
  },
  _count: { select: { orderItems: true, cartItems: true, wishlist: true } },
};

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  const root = slugify(base) || 'product';
  let candidate = root;
  let i = 1;
  while (true) {
    const existing = await prisma.product.findUnique({ where: { slug: candidate } });
    if (!existing || existing.id === excludeId) return candidate;
    candidate = `${root}-${++i}`;
  }
}

async function uniqueSku(base: string, excludeId?: string): Promise<string> {
  let candidate = base.trim();
  let i = 1;
  while (true) {
    const existing = await prisma.product.findUnique({ where: { sku: candidate } });
    const existingV = await prisma.productVariant.findUnique({ where: { sku: candidate } });
    if ((!existing || existing.id === excludeId) && !existingV) return candidate;
    candidate = `${base.trim()}-${++i}`;
  }
}

// ---------- List ----------
productsRouter.get('/', async (req, res, next) => {
  try {
    const q = req.query as Record<string, string | undefined>;
    const page = Math.max(1, parseInt(q.page ?? '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(q.pageSize ?? '20', 10) || 20));
    const where: Prisma.ProductWhereInput = {
      ...(q.search ? {
        OR: [
          { name: { contains: q.search } },
          { sku: { contains: q.search } },
          { description: { contains: q.search } },
        ],
      } : {}),
      ...(q.categoryId ? { categoryId: q.categoryId } : {}),
      ...(q.status === 'active' ? { isActive: true } : q.status === 'inactive' ? { isActive: false } : {}),
      ...(q.featured === 'true' ? { featured: true } : {}),
    };
    const orderBy: Prisma.ProductOrderByWithRelationInput =
      q.sort === 'name' ? { name: 'asc' }
      : q.sort === 'price_asc' ? { regularPrice: 'asc' }
      : q.sort === 'price_desc' ? { regularPrice: 'desc' }
      : q.sort === 'stock' ? { stock: 'asc' }
      : { createdAt: 'desc' };

    const [total, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where, orderBy,
        skip: (page - 1) * pageSize, take: pageSize,
        include: {
          category: { select: { id: true, name: true } },
          images: { orderBy: { sortOrder: 'asc' }, take: 1 },
          variants: { select: { id: true, sku: true, price: true, stock: true, isActive: true, color: { select: { name: true, hexCode: true } } } },
          _count: { select: { variants: true } },
        },
      }),
    ]);
    res.json({ products, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
  } catch (e) { next(e); }
});

// ---------- Detail ----------
productsRouter.get('/:id', async (req, res, next) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: productInclude,
    });
    if (!product) throw notFound('Product not found');
    res.json({ product });
  } catch (e) { next(e); }
});

// ---------- Create ----------
productsRouter.post('/', validateBody(productSchema), async (req, res, next) => {
  try {
    const data = req.body;
    validateQuantityRules(data.sellingUnit, Number(data.minQty), Number(data.qtyIncrement));

    const category = await prisma.category.findUnique({ where: { id: data.categoryId } });
    if (!category) throw badRequest('Category not found');

    const slug = data.slug ? slugify(data.slug) : await uniqueSlug(data.name);
    const slugDup = await prisma.product.findUnique({ where: { slug } });
    if (slugDup) throw conflict('A product with this slug already exists', 'SLUG_TAKEN');

    const sku = await uniqueSku(data.sku);
    const { variants, ...productData } = data;

    const product = await prisma.product.create({
      data: {
        ...productData,
        slug, sku,
        minQty: new Prisma.Decimal(data.minQty),
        qtyIncrement: new Prisma.Decimal(data.qtyIncrement),
        regularPrice: new Prisma.Decimal(data.regularPrice),
        offerPrice: data.offerPrice != null ? new Prisma.Decimal(data.offerPrice) : null,
        stock: new Prisma.Decimal(data.stock),
        variants: variants?.length ? {
          create: variants.map((v: z.infer<typeof variantSchema>) => ({
            colorId: v.colorId ?? null,
            colorName: v.colorName ?? null,
            sku: v.sku,
            price: new Prisma.Decimal(v.price),
            regularPrice: v.regularPrice != null ? new Prisma.Decimal(v.regularPrice) : null,
            offerPrice: v.offerPrice != null ? new Prisma.Decimal(v.offerPrice) : null,
            stock: new Prisma.Decimal(v.stock),
            isActive: v.isActive,
          })),
        } : undefined,
      },
      include: productInclude,
    });
    await audit(req, 'product.create', 'Product', product.id, { name: product.name, sku: product.sku });
    res.status(201).json({ product });
  } catch (e) { next(e); }
});

// ---------- Update ----------
productsRouter.put('/:id', validateBody(productSchema.omit({ variants: true }).partial()), async (req, res, next) => {
  try {
    const existing = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound('Product not found');
    const data = req.body;

    if (data.categoryId) {
      const category = await prisma.category.findUnique({ where: { id: data.categoryId } });
      if (!category) throw badRequest('Category not found');
    }
    const sellingUnit = data.sellingUnit ?? existing.sellingUnit;
    const minQty = data.minQty != null ? Number(data.minQty) : Number(existing.minQty);
    const qtyIncrement = data.qtyIncrement != null ? Number(data.qtyIncrement) : Number(existing.qtyIncrement);
    validateQuantityRules(sellingUnit, minQty, qtyIncrement);

    if (data.slug) {
      const slug = slugify(data.slug);
      const dup = await prisma.product.findFirst({ where: { slug, id: { not: existing.id } } });
      if (dup) throw conflict('A product with this slug already exists', 'SLUG_TAKEN');
      data.slug = slug;
    }
    if (data.sku && data.sku !== existing.sku) {
      const vDup = await prisma.productVariant.findUnique({ where: { sku: data.sku } });
      if (vDup) throw conflict('This SKU is already used by a variant', 'SKU_TAKEN');
      const pDup = await prisma.product.findFirst({ where: { sku: data.sku, id: { not: existing.id } } });
      if (pDup) throw conflict('This SKU is already used by another product', 'SKU_TAKEN');
    }

    const { minQty: _a, qtyIncrement: _b, regularPrice: _c, offerPrice: _d, stock: _e, ...rest } = data;
    const product = await prisma.product.update({
      where: { id: existing.id },
      data: {
        ...rest,
        ...(data.minQty != null ? { minQty: new Prisma.Decimal(data.minQty) } : {}),
        ...(data.qtyIncrement != null ? { qtyIncrement: new Prisma.Decimal(data.qtyIncrement) } : {}),
        ...(data.regularPrice != null ? { regularPrice: new Prisma.Decimal(data.regularPrice) } : {}),
        ...(data.offerPrice !== undefined ? { offerPrice: data.offerPrice != null ? new Prisma.Decimal(data.offerPrice) : null } : {}),
        ...(data.stock != null ? { stock: new Prisma.Decimal(data.stock) } : {}),
      },
      include: productInclude,
    });
    await audit(req, 'product.update', 'Product', product.id);
    res.json({ product });
  } catch (e) { next(e); }
});

// ---------- Delete ----------
productsRouter.delete('/:id', async (req, res, next) => {
  try {
    const existing = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { orderItems: true, cartItems: true, wishlist: true } } },
    });
    if (!existing) throw notFound('Product not found');
    if (existing._count.orderItems > 0) {
      throw conflict(
        'Cannot delete: this product appears in order history. Deactivate it instead to preserve order records.',
        'PRODUCT_IN_ORDERS',
      );
    }
    // Remove image files before deleting rows.
    const { deleteProductImages } = await import('../../services/imageStore');
    await deleteProductImages(req.params.id);
    await prisma.product.delete({ where: { id: existing.id } });
    await audit(req, 'product.delete', 'Product', existing.id, { name: existing.name, sku: existing.sku });
    res.json({ message: 'Product deleted' });
  } catch (e) { next(e); }
});

// ---------- Variants ----------
const variantUpdateSchema = variantSchema.omit({ id: true }).partial();

productsRouter.post('/:id/variants', validateBody(variantSchema.omit({ id: true })), async (req, res, next) => {
  try {
    const product = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!product) throw notFound('Product not found');
    const v = req.body;
    const skuDup = await prisma.productVariant.findUnique({ where: { sku: v.sku } });
    if (skuDup) throw conflict('This SKU is already in use', 'SKU_TAKEN');
    const pSku = await prisma.product.findUnique({ where: { sku: v.sku } });
    if (pSku) throw conflict('This SKU belongs to a product', 'SKU_TAKEN');

    let colorName = v.colorName ?? null;
    if (v.colorId) {
      const color = await prisma.colour.findUnique({ where: { id: v.colorId } });
      if (!color) throw badRequest('Colour not found');
      colorName = color.name;
    }
    const variant = await prisma.productVariant.create({
      data: {
        productId: product.id,
        colorId: v.colorId ?? null,
        colorName,
        sku: v.sku,
        price: new Prisma.Decimal(v.price),
        regularPrice: v.regularPrice != null ? new Prisma.Decimal(v.regularPrice) : null,
        offerPrice: v.offerPrice != null ? new Prisma.Decimal(v.offerPrice) : null,
        stock: new Prisma.Decimal(v.stock),
        isActive: v.isActive,
      },
      include: { color: { select: { id: true, name: true, hexCode: true } } },
    });
    await audit(req, 'variant.create', 'ProductVariant', variant.id, { sku: v.sku });
    res.status(201).json({ variant });
  } catch (e) { next(e); }
});

productsRouter.put('/:id/variants/:variantId', validateBody(variantUpdateSchema), async (req, res, next) => {
  try {
    const variant = await prisma.productVariant.findFirst({
      where: { id: req.params.variantId, productId: req.params.id },
    });
    if (!variant) throw notFound('Variant not found');
    const v = req.body;
    if (v.sku && v.sku !== variant.sku) {
      const dup = await prisma.productVariant.findFirst({ where: { sku: v.sku, id: { not: variant.id } } });
      const pDup = await prisma.product.findUnique({ where: { sku: v.sku } });
      if (dup || pDup) throw conflict('This SKU is already in use', 'SKU_TAKEN');
    }
    if (v.colorId) {
      const color = await prisma.colour.findUnique({ where: { id: v.colorId } });
      if (!color) throw badRequest('Colour not found');
      v.colorName = color.name;
    }
    const { price: p, regularPrice: rp, offerPrice: op, stock: s, ...rest } = v;
    const updated = await prisma.productVariant.update({
      where: { id: variant.id },
      data: {
        ...rest,
        ...(p != null ? { price: new Prisma.Decimal(p) } : {}),
        ...(rp !== undefined ? { regularPrice: rp != null ? new Prisma.Decimal(rp) : null } : {}),
        ...(op !== undefined ? { offerPrice: op != null ? new Prisma.Decimal(op) : null } : {}),
        ...(s != null ? { stock: new Prisma.Decimal(s) } : {}),
      },
      include: { color: { select: { id: true, name: true, hexCode: true } } },
    });
    await audit(req, 'variant.update', 'ProductVariant', updated.id);
    res.json({ variant: updated });
  } catch (e) { next(e); }
});

productsRouter.delete('/:id/variants/:variantId', async (req, res, next) => {
  try {
    const variant = await prisma.productVariant.findFirst({
      where: { id: req.params.variantId, productId: req.params.id },
      include: { _count: { select: { orderItems: true, cartItems: true } } },
    });
    if (!variant) throw notFound('Variant not found');
    if (variant._count.orderItems > 0 || variant._count.cartItems > 0) {
      throw conflict('Cannot delete: variant is referenced by orders or carts. Deactivate it instead.', 'VARIANT_IN_USE');
    }
    await prisma.productVariant.delete({ where: { id: variant.id } });
    await audit(req, 'variant.delete', 'ProductVariant', variant.id, { sku: variant.sku });
    res.json({ message: 'Variant deleted' });
  } catch (e) { next(e); }
});
