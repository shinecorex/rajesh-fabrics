import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { validateBody } from '../../middleware/validate';
import { notFound, conflict } from '../../utils/apiError';
import { audit } from '../../services/audit';

export const coloursRouter = Router();

const colourSchema = z.object({
  name: z.string().trim().min(1).max(80),
  hexCode: z.string().trim().regex(/^#?[0-9a-fA-F]{6}$/, 'Hex code must be like #336699').optional().nullable(),
  isActive: z.coerce.boolean().default(true),
});

coloursRouter.get('/', async (req, res, next) => {
  try {
    const colours = await prisma.colour.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { variants: true } } },
    });
    res.json({ colours });
  } catch (e) { next(e); }
});

coloursRouter.post('/', validateBody(colourSchema), async (req, res, next) => {
  try {
    const { name, hexCode, isActive } = req.body;
    const colour = await prisma.colour.create({
      data: { name, hexCode: hexCode ? (hexCode.startsWith('#') ? hexCode : `#${hexCode}`) : null, isActive },
    });
    await audit(req, 'colour.create', 'Colour', colour.id, { name });
    res.status(201).json({ colour });
  } catch (e) { next(e); }
});

coloursRouter.put('/:id', validateBody(colourSchema.partial()), async (req, res, next) => {
  try {
    const existing = await prisma.colour.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound('Colour not found');
    const { hexCode, ...rest } = req.body;
    const colour = await prisma.colour.update({
      where: { id: existing.id },
      data: {
        ...rest,
        ...(hexCode !== undefined ? { hexCode: hexCode ? (hexCode.startsWith('#') ? hexCode : `#${hexCode}`) : null } : {}),
      },
    });
    await audit(req, 'colour.update', 'Colour', colour.id);
    res.json({ colour });
  } catch (e) { next(e); }
});

coloursRouter.delete('/:id', async (req, res, next) => {
  try {
    const existing = await prisma.colour.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { variants: true } } },
    });
    if (!existing) throw notFound('Colour not found');
    if (existing._count.variants > 0) {
      throw conflict('Cannot delete: this colour is used by product variants. Deactivate it instead.', 'COLOUR_IN_USE');
    }
    await prisma.colour.delete({ where: { id: existing.id } });
    await audit(req, 'colour.delete', 'Colour', existing.id, { name: existing.name });
    res.json({ message: 'Colour deleted' });
  } catch (e) { next(e); }
});
