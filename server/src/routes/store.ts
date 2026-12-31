import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { notFound } from '../utils/apiError';
import { slugify } from '../utils/slug';

export const storeRouter = Router();

// Public-safe product shape: only active products/variants/images.
const publicProductInclude = {
  category: { select: { id: true, name: true, slug: true, parentId: true } },
  images: {
    where: { /* all images are public once product is active */ },
    orderBy: { sortOrder: 'asc' as const },
  },
  variants: {
    where: { isActive: true },
    select: {
      id: true, sku: true, colorId: true, colorName: true,
      price: true, regularPrice: true, offerPrice: true, stock: true,
      color: { select: { id: true, name: true, hexCode: true } },
    },
    orderBy: { createdAt: 'asc' as const },
  },
} as const;

function effectivePrice(p: { offerPrice: Prisma.Decimal | null; regularPrice: Prisma.Decimal }) {
  return Number(p.offerPrice ?? p.regularPrice);
}

// ---------- Categories (public, active only, tree) ----------
storeRouter.get('/categories', async (_req, res, next) => {
  try {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: { select: { products: { where: { isActive: true } } } },
      },
    });
    const roots = categories.filter((c) => !c.parentId);
    const tree = roots.map((r) => ({
      ...r,
      children: categories.filter((c) => c.parentId === r.id),
    }));
    res.json({ categories: tree });
  } catch (e) { next(e); }
});

storeRouter.get('/categories/:slug', async (req, res, next) => {
  try {
    const slug = slugify(req.params.slug);
    const category = await prisma.category.findFirst({
      where: { slug, isActive: true },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        children: { where: { isActive: true }, select: { id: true, name: true, slug: true, imageUrl: true, sortOrder: true } },
        _count: { select: { products: { where: { isActive: true } } } },
      },
    });
    if (!category) throw notFound('Category not found');
    res.json({ category });
  } catch (e) { next(e); }
});

// Active colours for storefront filters.
storeRouter.get('/colours', async (_req, res, next) => {
  try {
    const colours = await prisma.colour.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, hexCode: true },
    });
    res.json({ colours });
  } catch (e) { next(e); }
});

// ---------- Products ----------
interface ProductQuery {
  search?: string; category?: string; colour?: string; material?: string;
  minPrice?: string; maxPrice?: string; unit?: string; stock?: string;
  featured?: string; sort?: string; page?: string; pageSize?: string;
}

function buildProductWhere(q: ProductQuery): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = { isActive: true };

  if (q.search) {
    where.OR = [
      { name: { contains: q.search } },
      { description: { contains: q.search } },
      { material: { contains: q.search } },
      { sku: { contains: q.search } },
      { variants: { some: { isActive: true, sku: { contains: q.search } } } },
    ];
  }

  return where;
}

// Category filter needs async resolution — kept as helper.
async function resolveCategoryIds(ref: string): Promise<string[]> {
  const category = await prisma.category.findFirst({
    where: { OR: [{ slug: ref }, { id: ref }] },
    include: { children: { where: { isActive: true }, select: { id: true } } },
  });
  if (!category) return [];
  return [category.id, ...category.children.map((c) => c.id)];
}

async function buildWhere(q: ProductQuery): Promise<Prisma.ProductWhereInput> {
  const where = buildProductWhere(q);

  if (q.category) {
    const ids = await resolveCategoryIds(q.category);
    if (ids.length === 0) {
      where.categoryId = '__none__'; // match nothing
    } else {
      where.categoryId = { in: ids };
    }
  }
  if (q.colour) {
    where.variants = {
      some: {
        isActive: true,
        OR: [{ colorId: q.colour }, { colorName: { contains: q.colour } }],
      },
    };
  }
  if (q.material) where.material = { contains: q.material };
  if (q.unit === 'METRE' || q.unit === 'PIECE') where.sellingUnit = q.unit;
  if (q.featured === 'true') where.featured = true;

  const priceFilter: Prisma.DecimalFilter = {};
  if (q.minPrice && !isNaN(Number(q.minPrice))) priceFilter.gte = new Prisma.Decimal(q.minPrice);
  if (q.maxPrice && !isNaN(Number(q.maxPrice))) priceFilter.lte = new Prisma.Decimal(q.maxPrice);
  // Filter on the effective selling price basis (regular price used for range).
  if (Object.keys(priceFilter).length) {
    where.AND = [...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []),
      { OR: [{ offerPrice: priceFilter }, { offerPrice: null, regularPrice: priceFilter }] }];
  }

  if (q.stock === 'in') {
    where.AND = [...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []), {
      OR: [
        { variants: { some: { isActive: true, stock: { gt: 0 } } } },
        { variants: { none: {} }, stock: { gt: 0 } },
      ],
    }];
  }
  return where;
}

function buildOrderBy(sort?: string): Prisma.ProductOrderByWithRelationInput {
  switch (sort) {
    case 'price_asc': return { regularPrice: 'asc' };
    case 'price_desc': return { regularPrice: 'desc' };
    case 'name': return { name: 'asc' };
    default: return { createdAt: 'desc' }; // newest
  }
}

storeRouter.get('/products', async (req, res, next) => {
  try {
    const q = req.query as unknown as ProductQuery;
    const pageRaw = q.page ?? '1';
    const pageSizeRaw = q.pageSize ?? '24';
    const pageNum = Number(pageRaw);
    const sizeNum = Number(pageSizeRaw);
    if (!Number.isInteger(pageNum) || pageNum < 1 || pageNum > 10000 ||
        !Number.isInteger(sizeNum) || sizeNum < 1 || sizeNum > 48) {
      res.status(400).json({ error: 'Invalid pagination parameters' });
      return;
    }
    const page = pageNum;
    const pageSize = sizeNum;
    const where = await buildWhere(q);

    const [total, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy: buildOrderBy(q.sort),
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: publicProductInclude,
      }),
    ]);
    res.json({
      products: products.map((p) => ({ ...p, price: effectivePrice(p) })),
      pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) },
    });
  } catch (e) { next(e); }
});

// Featured products (for homepage)
storeRouter.get('/products/featured', async (_req, res, next) => {
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true, featured: true },
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: publicProductInclude,
    });
    res.json({ products: products.map((p) => ({ ...p, price: effectivePrice(p) })) });
  } catch (e) { next(e); }
});

// New arrivals
storeRouter.get('/products/new-arrivals', async (_req, res, next) => {
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: publicProductInclude,
    });
    res.json({ products: products.map((p) => ({ ...p, price: effectivePrice(p) })) });
  } catch (e) { next(e); }
});

// Product detail by slug
storeRouter.get('/products/:slug', async (req, res, next) => {
  try {
    const slug = slugify(req.params.slug);
    const product = await prisma.product.findFirst({
      where: { slug, isActive: true },
      include: {
        ...publicProductInclude,
        category: { select: { id: true, name: true, slug: true, parentId: true, description: true } },
      },
    });
    if (!product) throw notFound('Product not found');
    res.json({ product: { ...product, price: effectivePrice(product) } });
  } catch (e) { next(e); }
});

// ---------- Public shop settings (whitelisted keys only) ----------
const PUBLIC_SETTING_KEYS = [
  'shop.name', 'shop.tagline', 'shop.phone', 'shop.email', 'shop.address',
  'shop.whatsapp', 'shop.hours', 'social.instagram', 'social.facebook',
  'shop.currency', 'shop.free_shipping_over',
];

storeRouter.get('/settings/public', async (_req, res, next) => {
  try {
    const rows = await prisma.setting.findMany({ where: { key: { in: PUBLIC_SETTING_KEYS } } });
    const settings: Record<string, string> = {};
    for (const r of rows) settings[r.key] = r.value;
    res.json({ settings });
  } catch (e) { next(e); }
});
