import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { requireAuth } from '../middleware/auth';
import { badRequest, notFound } from '../utils/apiError';
import { audit } from '../services/audit';

export const addressesRouter = Router();
addressesRouter.use(requireAuth);

const addressSchema = z.object({
  label: z.string().max(40).default('Home'),
  fullName: z.string().min(2).max(120),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  line1: z.string().min(3).max(200),
  line2: z.string().max(200).optional(),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  pincode: z.string().regex(/^\d{6}$/, 'Enter a valid 6-digit pincode'),
  country: z.string().max(60).default('India'),
  isDefault: z.boolean().optional(),
});

addressesRouter.get('/', async (req, res, next) => {
  try {
    const addresses = await prisma.address.findMany({
      where: { userId: req.user!.sub },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
    res.json({ addresses });
  } catch (e) { next(e); }
});

addressesRouter.post('/', async (req, res, next) => {
  try {
    const data = addressSchema.parse(req.body);
    const address = await prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.address.updateMany({ where: { userId: req.user!.sub }, data: { isDefault: false } });
      }
      const isFirst = (await tx.address.count({ where: { userId: req.user!.sub } })) === 0;
      return tx.address.create({
        data: { ...data, userId: req.user!.sub, isDefault: data.isDefault ?? isFirst },
      });
    });
    void audit(req, 'address.create', 'Address', address.id);
    res.status(201).json({ address });
  } catch (e) { next(e); }
});

addressesRouter.put('/:id', async (req, res, next) => {
  try {
    const data = addressSchema.partial().parse(req.body);
    const existing = await prisma.address.findFirst({ where: { id: req.params.id, userId: req.user!.sub } });
    if (!existing) throw notFound('Address not found');
    const address = await prisma.$transaction(async (tx) => {
      if (data.isDefault) await tx.address.updateMany({ where: { userId: req.user!.sub }, data: { isDefault: false } });
      return tx.address.update({ where: { id: existing.id }, data });
    });
    void audit(req, 'address.update', 'Address', address.id);
    res.json({ address });
  } catch (e) { next(e); }
});

addressesRouter.delete('/:id', async (req, res, next) => {
  try {
    const existing = await prisma.address.findFirst({ where: { id: req.params.id, userId: req.user!.sub } });
    if (!existing) throw notFound('Address not found');
    const used = await prisma.order.count({ where: { addressId: existing.id } });
    if (used > 0) throw badRequest('This address is used by an order and cannot be deleted', 'ADDRESS_IN_USE');
    await prisma.address.delete({ where: { id: existing.id } });
    void audit(req, 'address.delete', 'Address', existing.id);
    res.json({ ok: true });
  } catch (e) { next(e); }
});
