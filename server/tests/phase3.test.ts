import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';

// No live DB in CI/dev — mock prisma reads for public storefront routes.
vi.mock('../src/config/prisma', () => ({
  prisma: {
    product: {
      findMany: vi.fn(async () => []),
      findUnique: vi.fn(async () => null),
      findFirst: vi.fn(async () => null),
      count: vi.fn(async () => 0),
    },
    category: {
      findMany: vi.fn(async () => []),
      findUnique: vi.fn(async () => null),
      findFirst: vi.fn(async () => null),
    },
    colour: { findMany: vi.fn(async () => []) },
    setting: { findMany: vi.fn(async () => []) },
    wishlistItem: {
      findMany: vi.fn(async () => []),
      findUnique: vi.fn(async () => null),
      upsert: vi.fn(async () => ({})),
      deleteMany: vi.fn(async () => ({})),
      create: vi.fn(async () => ({})),
      delete: vi.fn(async () => ({})),
    },
    user: { findUnique: vi.fn(async () => ({ isActive: true })) },
    staffPermission: { findUnique: vi.fn(async () => null) },
  },
}));

import { createApp } from '../src/app';

const app = createApp();

describe('Phase 3 — public storefront', () => {
  it('GET /api/health responds (200 ok or 503 when DB unreachable)', async () => {
    const res = await request(app).get('/api/health');
    expect([200, 503]).toContain(res.status);
  });

  it('GET /api/products is public and returns a list envelope', async () => {
    const res = await request(app).get('/api/products?page=1&limit=12');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('products');
    expect(res.body).toHaveProperty('pagination');
    expect(Array.isArray(res.body.products)).toBe(true);
  });

  it('GET /api/products validates bad pagination', async () => {
    const res = await request(app).get('/api/products?page=-5');
    expect(res.status).toBe(400);
  });

  it('GET /api/categories is public', async () => {
    const res = await request(app).get('/api/categories');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('categories');
  });

  it('product search works via ?search= on /api/products', async () => {
    const res = await request(app).get('/api/products?search=cotton');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('products');
  });

  it('GET /api/colours is public', async () => {
    const res = await request(app).get('/api/colours');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('colours');
  });

  it('GET /robots.txt and /sitemap.xml are public', async () => {
    const robots = await request(app).get('/robots.txt');
    expect(robots.status).toBe(200);
    expect(robots.text).toContain('Sitemap');
    const sitemap = await request(app).get('/sitemap.xml');
    expect(sitemap.status).toBe(200);
    expect(sitemap.text).toContain('<urlset');
  });

  it('wishlist endpoints require auth', async () => {
    expect((await request(app).get('/api/wishlist')).status).toBe(401);
    expect((await request(app).post('/api/wishlist').send({ productId: 'x' })).status).toBe(401);
  });
});
