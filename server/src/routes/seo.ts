import { Router } from 'express';
import { prisma } from '../config/prisma';
import { env } from '../config/env';

export const seoRouter = Router();

const BASE_URL = () => (env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');

seoRouter.get('/robots.txt', (_req, res) => {
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /control-panel-secure\nDisallow: /api/\nDisallow: /account\nDisallow: /cart\nDisallow: /checkout\nDisallow: /orders\nDisallow: /wishlist\n\nSitemap: ${BASE_URL()}/sitemap.xml\n`,
  );
});

seoRouter.get('/sitemap.xml', async (_req, res, next) => {
  try {
    const [products, categories] = await Promise.all([
      prisma.product.findMany({
        where: { isActive: true },
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
        take: 5000,
      }),
      prisma.category.findMany({
        where: { isActive: true },
        select: { slug: true, updatedAt: true },
      }),
    ]);
    const base = BASE_URL();
    const url = (loc: string, lastmod?: Date, priority = '0.6') =>
      `  <url><loc>${base}${loc}</loc>${lastmod ? `<lastmod>${lastmod.toISOString().slice(0, 10)}</lastmod>` : ''}<priority>${priority}</priority></url>`;

    const staticPages = [
      url('/', undefined, '1.0'),
      url('/shop', undefined, '0.9'),
      url('/categories', undefined, '0.8'),
      url('/about', undefined, '0.4'),
      url('/contact', undefined, '0.4'),
      url('/privacy', undefined, '0.2'),
      url('/terms', undefined, '0.2'),
      url('/shipping', undefined, '0.2'),
      url('/returns', undefined, '0.2'),
    ].join('\n');

    const catUrls = categories.map((c) => url(`/category/${c.slug}`, c.updatedAt, '0.7')).join('\n');
    const prodUrls = products.map((p) => url(`/product/${p.slug}`, p.updatedAt, '0.8')).join('\n');

    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${staticPages}\n${catUrls}\n${prodUrls}\n</urlset>`,
    );
  } catch (e) { next(e); }
});
