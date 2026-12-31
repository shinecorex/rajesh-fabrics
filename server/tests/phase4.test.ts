import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';

vi.mock('../src/config/prisma', () => ({
  prisma: {
    cart: { findUnique: vi.fn(async () => null), upsert: vi.fn(async () => ({ id: 'c1' })), findFirst: vi.fn(async () => null) },
    cartItem: { findUnique: vi.fn(async () => null), findFirst: vi.fn(async () => null), create: vi.fn(async () => ({})), update: vi.fn(async () => ({})), delete: vi.fn(async () => ({})), deleteMany: vi.fn(async () => ({})) },
    product: { findUnique: vi.fn(async () => null), findFirst: vi.fn(async () => null), findMany: vi.fn(async () => []), count: vi.fn(async () => 0) },
    productVariant: { findFirst: vi.fn(async () => null), findUnique: vi.fn(async () => null) },
    address: { findMany: vi.fn(async () => []), findFirst: vi.fn(async () => null), count: vi.fn(async () => 0), create: vi.fn(async () => ({})), update: vi.fn(async () => ({})), delete: vi.fn(async () => ({})), updateMany: vi.fn(async () => ({})) },
    order: { findUnique: vi.fn(async () => null), findFirst: vi.fn(async () => null), findMany: vi.fn(async () => []), count: vi.fn(async () => 0) },
    coupon: { findUnique: vi.fn(async () => null), update: vi.fn(async () => ({})) },
    setting: { findMany: vi.fn(async () => []) },
    user: { findUnique: vi.fn(async () => ({ isActive: true })) },
    staffPermission: { findUnique: vi.fn(async () => null) },
    $transaction: vi.fn(async (fn: any) => fn({
      $executeRaw: vi.fn(async () => 1),
      order: { create: vi.fn(async () => ({ id: 'o1', orderNumber: 'RF-TEST' })) },
      coupon: { update: vi.fn(async () => ({})) },
      cart: { findUnique: vi.fn(async () => ({ id: 'c1' })) },
      cartItem: { deleteMany: vi.fn(async () => ({})) },
    })),
  },
}));

import { createApp } from '../src/app';

const app = createApp();

describe('Phase 4 — cart, checkout & orders auth', () => {
  it('cart endpoints require authentication', async () => {
    expect((await request(app).get('/api/cart')).status).toBe(401);
    expect((await request(app).post('/api/cart/items').send({ productId: 'x', quantity: 1 })).status).toBe(401);
    expect((await request(app).delete('/api/cart')).status).toBe(401);
    expect((await request(app).post('/api/cart/merge').send({ items: [] })).status).toBe(401);
  });

  it('address endpoints require authentication', async () => {
    expect((await request(app).get('/api/addresses')).status).toBe(401);
    expect((await request(app).post('/api/addresses').send({})).status).toBe(401);
  });

  it('order endpoints require authentication', async () => {
    expect((await request(app).get('/api/orders')).status).toBe(401);
    expect((await request(app).post('/api/orders').send({})).status).toBe(401);
    expect((await request(app).get('/api/orders/abc')).status).toBe(401);
  });
});
