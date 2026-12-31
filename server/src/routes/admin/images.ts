import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { validateBody } from '../../middleware/validate';
import { notFound, badRequest } from '../../utils/apiError';
import { saveProductImage, deleteImageFile } from '../../services/imageStore';
import { audit } from '../../services/audit';

export const imagesRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    const ok = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.mimetype);
    if (!ok) {
      cb(new Error('Only JPEG, PNG, WebP or AVIF images are allowed'));
      return;
    }
    cb(null, true);
  },
});

// Upload one or more images for a product.
imagesRouter.post('/:productId/images', upload.array('images', 10), async (req, res, next) => {
  try {
    const product = await prisma.product.findUnique({ where: { id: req.params.productId } });
    if (!product) throw notFound('Product not found');
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (files.length === 0) throw badRequest('No image files provided', 'NO_FILES');

    const maxOrder = await prisma.productImage.aggregate({
      where: { productId: product.id }, _max: { sortOrder: true },
    });
    let nextOrder = (maxOrder._max.sortOrder ?? -1) + 1;

    const created = [];
    for (const file of files) {
      const url = await saveProductImage(product.id, file.buffer, file.mimetype);
      const image = await prisma.productImage.create({
        data: { productId: product.id, url, altText: file.originalname?.slice(0, 200) ?? null, sortOrder: nextOrder++ },
      });
      created.push(image);
    }
    await audit(req, 'image.upload', 'Product', product.id, { count: created.length });
    res.status(201).json({ images: created });
  } catch (e) { next(e); }
});

// Reorder images / set main image (sortOrder 0 = main).
imagesRouter.put('/:productId/images/order', validateBody(z.object({
  orderedIds: z.array(z.string()).min(1),
})), async (req, res, next) => {
  try {
    const { orderedIds } = req.body;
    const images = await prisma.productImage.findMany({ where: { productId: req.params.productId } });
    const ids = new Set(images.map((i) => i.id));
    if (orderedIds.some((id: string) => !ids.has(id)) || orderedIds.length !== images.length) {
      throw badRequest('orderedIds must contain exactly all image ids for this product', 'BAD_ORDER');
    }
    await prisma.$transaction(
      orderedIds.map((id: string, idx: number) =>
        prisma.productImage.update({ where: { id }, data: { sortOrder: idx } })),
    );
    res.json({ message: 'Image order updated' });
  } catch (e) { next(e); }
});

imagesRouter.put('/:productId/images/:imageId', validateBody(z.object({
  altText: z.string().max(300).nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
})), async (req, res, next) => {
  try {
    const image = await prisma.productImage.findFirst({
      where: { id: req.params.imageId, productId: req.params.productId },
    });
    if (!image) throw notFound('Image not found');
    const updated = await prisma.productImage.update({ where: { id: image.id }, data: req.body });
    res.json({ image: updated });
  } catch (e) { next(e); }
});

imagesRouter.delete('/:productId/images/:imageId', async (req, res, next) => {
  try {
    const image = await prisma.productImage.findFirst({
      where: { id: req.params.imageId, productId: req.params.productId },
    });
    if (!image) throw notFound('Image not found');
    await prisma.productImage.delete({ where: { id: image.id } });
    await deleteImageFile(image.url);
    await audit(req, 'image.delete', 'Product', req.params.productId, { url: image.url });
    res.json({ message: 'Image deleted' });
  } catch (e) { next(e); }
});
