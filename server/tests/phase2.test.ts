import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// Minimal prisma mock: attachUser's isActive lookup + staff permission lookup.
vi.mock('../src/config/prisma', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async () => ({ isActive: true })),
    },
    staffPermission: {
      findUnique: vi.fn(async () => null),
    },
  },
}));

import { createApp } from '../src/app';
import { validateQuantity, validateQuantityRules } from '../src/utils/quantity';
import { slugify } from '../src/utils/slug';
import { env } from '../src/config/env';

const app = createApp();

function token(payload: object) {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: '1h' });
}

describe('quantity validation', () => {
  const metre = { sellingUnit: 'METRE', minQty: 1, qtyIncrement: 0.5 };
  const piece = { sellingUnit: 'PIECE', minQty: 1, qtyIncrement: 1 };

  it('allows decimal metre quantities on increment', () => {
    expect(() => validateQuantity(metre, 2.5)).not.toThrow();
    expect(() => validateQuantity(metre, 1)).not.toThrow();
  });
  it('rejects off-increment and below-min metre quantities', () => {
    expect(() => validateQuantity(metre, 2.3)).toThrowError(/steps of 0.5/);
    expect(() => validateQuantity(metre, 0.5)).toThrowError(/Minimum quantity/);
    expect(() => validateQuantity(metre, 0)).toThrowError();
    expect(() => validateQuantity(metre, -1)).toThrowError();
  });
  it('piece items require whole numbers', () => {
    expect(() => validateQuantity(piece, 3)).not.toThrow();
    expect(() => validateQuantity(piece, 1.5)).toThrowError(/whole numbers/);
    expect(() => validateQuantity(piece, 0.5)).toThrowError();
  });
  it('validates rule fields', () => {
    expect(() => validateQuantityRules('METRE', 0.5, 0.25)).not.toThrow();
    expect(() => validateQuantityRules('PIECE', 1.5, 1)).toThrowError(/whole number/);
    expect(() => validateQuantityRules('PIECE', 1, 0.5)).toThrowError(/whole number/);
    expect(() => validateQuantityRules('METRE', 0, 1)).toThrowError();
    expect(() => validateQuantityRules('BOX', 1, 1)).toThrowError(/METRE or PIECE/);
  });
});

describe('slugify', () => {
  it('produces clean slugs', () => {
    expect(slugify('Men\'s Wool Suiting — 60"')).toBe('mens-wool-suiting-60');
    expect(slugify('  Silk   Brocade!! ')).toBe('silk-brocade');
  });
});

describe('admin API authorization', () => {
  it('rejects unauthenticated admin requests', async () => {
    const res = await request(app).get('/api/admin/products');
    expect(res.status).toBe(401);
  });
  it('rejects customer sessions on admin routes', async () => {
    const t = token({ sub: 'u1', email: 'c@x.com', role: 'CUSTOMER' });
    const res = await request(app).get('/api/admin/products').set('Cookie', `rf_token=${t}`);
    expect(res.status).toBe(403);
  });
  it('rejects non-adminSession tokens even for OWNER role', async () => {
    const t = token({ sub: 'u2', email: 'o@x.com', role: 'OWNER' }); // no adminSession claim
    const res = await request(app).get('/api/admin/products').set('Cookie', `rf_token=${t}`);
    expect(res.status).toBe(403);
  });
  it('rejects CUSTOMER role even with forged adminSession claim', async () => {
    const t = token({ sub: 'u3', email: 'c@x.com', role: 'CUSTOMER', adminSession: true });
    const res = await request(app).get('/api/admin/inventory/overview').set('Cookie', `rf_token=${t}`);
    expect(res.status).toBe(403);
  });
});
