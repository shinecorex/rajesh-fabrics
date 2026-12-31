import { Router } from 'express';
import { prisma } from '../../config/prisma';

export const dashboardRouter = Router();

// Lightweight overview stats for the admin dashboard.
dashboardRouter.get('/stats', async (_req, res, next) => {
  try {
    const [
      totalProducts, activeProducts, totalCategories, totalColours,
      totalVariants, activeVariants, totalStockAgg,
      lowStockCount, outOfStockCount, totalCustomers, recentProducts,
    ] = await Promise.all([
      prisma.product.count(),
      prisma.product.count({ where: { isActive: true } }),
      prisma.category.count(),
      prisma.colour.count(),
      prisma.productVariant.count(),
      prisma.productVariant.count({ where: { isActive: true } }),
      prisma.productVariant.aggregate({ _sum: { stock: true } }),
      prisma.productVariant.count({ where: { stock: { gt: 0, lte: 5 } } }),
      prisma.productVariant.count({ where: { stock: { lte: 0 } } }),
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.product.findMany({
        orderBy: { createdAt: 'desc' }, take: 5,
        select: { id: true, name: true, sku: true, isActive: true, createdAt: true,
          images: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true } } },
      }),
    ]);
    res.json({
      products: { total: totalProducts, active: activeProducts },
      categories: totalCategories,
      colours: totalColours,
      variants: { total: totalVariants, active: activeVariants },
      stock: { total: Number(totalStockAgg._sum.stock ?? 0), lowStock: lowStockCount, outOfStock: outOfStockCount },
      customers: totalCustomers,
      recentProducts,
    });
  } catch (e) { next(e); }
});
