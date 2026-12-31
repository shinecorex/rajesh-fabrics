import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { validateBody } from '../../middleware/validate';
import { notFound, badRequest, conflict } from '../../utils/apiError';
import { slugify } from '../../utils/slug';
import { audit } from '../../services/audit';

export const categoriesRouter = Router();

const categorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().max(140).optional(),
  description: z.string().max(2000).optional().nullable(),
  imageUrl: z.string().max(500).optional().nullable(),
  parentId: z.string().nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.coerce.boolean().default(true),
});

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  let slug = slugify(base) || 'category';
  let candidate = slug;
  let i = 1;
  while (true) {
    const existing = await prisma.category.findUnique({ where: { slug: candidate } });
    if (!existing || existing.id === excludeId) return candidate;
    candidate = `${slug}-${++i}`;
  }
}

categoriesRouter.get('/', async (req, res, next) => {
  try {
    const { search, parentId, includeInactive } = req.query as Record<string, string | undefined>;
    const categories = await prisma.category.findMany({
      where: {
        ...(search ? { name: { contains: search } } : {}),
        ...(parentId === 'root' ? { parentId: null } : parentId ? { parentId } : {}),
        ...(!includeInactive ? { isActive: true } : {}),
      },
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { products: true, children: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    res.json({ categories });
  } catch (e) { next(e); }
});

categoriesRouter.post('/', validateBody(categorySchema), async (req, res, next) => {
  try {
    const data = req.body;
    if (data.parentId) {
      const parent = await prisma.category.findUnique({ where: { id: data.parentId } });
      if (!parent) throw badRequest('Parent category not found');
      if (parent.parentId) throw badRequest('Only one level of sub-categories is supported');
    }
    const slug = data.slug ? slugify(data.slug) : await uniqueSlug(data.name);
    const dup = await prisma.category.findUnique({ where: { slug } });
    if (dup) throw conflict('A category with this slug already exists', 'SLUG_TAKEN');
    const category = await prisma.category.create({
      data: { ...data, slug, description: data.description ?? null, imageUrl: data.imageUrl ?? null, parentId: data.parentId ?? null },
      include: { parent: { select: { id: true, name: true } }, _count: { select: { products: true, children: true } } },
    });
    await audit(req, 'category.create', 'Category', category.id, { name: category.name });
    res.status(201).json({ category });
  } catch (e) { next(e); }
});

categoriesRouter.get('/:id', async (req, res, next) => {
  try {
    const category = await prisma.category.findUnique({
      where: { id: req.params.id },
      include: {
        parent: { select: { id: true, name: true } },
        children: { select: { id: true, name: true, slug: true, isActive: true, sortOrder: true } },
        _count: { select: { products: true } },
      },
    });
    if (!category) throw notFound('Category not found');
    res.json({ category });
  } catch (e) { next(e); }
});

categoriesRouter.put('/:id', validateBody(categorySchema.partial()), async (req, res, next) => {
  try {
    const existing = await prisma.category.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound('Category not found');
    const data = req.body;

    if (data.parentId) {
      if (data.parentId === existing.id) throw badRequest('A category cannot be its own parent');
      const parent = await prisma.category.findUnique({ where: { id: data.parentId } });
      if (!parent) throw badRequest('Parent category not found');
      if (parent.parentId) throw badRequest('Only one level of sub-categories is supported');
    }
    if (data.slug) {
      const slug = slugify(data.slug);
      const dup = await prisma.category.findFirst({ where: { slug, id: { not: existing.id } } });
      if (dup) throw conflict('A category with this slug already exists', 'SLUG_TAKEN');
      data.slug = slug;
    }
    const category = await prisma.category.update({
      where: { id: existing.id },
      data: {
        ...data,
        description: data.description === undefined ? undefined : data.description,
      },
      include: { parent: { select: { id: true, name: true } }, _count: { select: { products: true, children: true } } },
    });
    await audit(req, 'category.update', 'Category', category.id);
    res.json({ category });
  } catch (e) { next(e); }
});

categoriesRouter.delete('/:id', async (req, res, next) => {
  try {
    const existing = await prisma.category.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { products: true, children: true } } },
    });
    if (!existing) throw notFound('Category not found');
    if (existing._count.products > 0) {
      throw conflict(
        `Cannot delete: ${existing._count.products} product(s) belong to this category. Reassign them first or deactivate the category instead.`,
        'CATEGORY_HAS_PRODUCTS',
      );
    }
    if (existing._count.children > 0) {
      throw conflict('Cannot delete: this category has sub-categories. Reassign or delete them first.', 'CATEGORY_HAS_CHILDREN');
    }
    await prisma.category.delete({ where: { id: existing.id } });
    await audit(req, 'category.delete', 'Category', existing.id, { name: existing.name });
    res.json({ message: 'Category deleted' });
  } catch (e) { next(e); }
});
