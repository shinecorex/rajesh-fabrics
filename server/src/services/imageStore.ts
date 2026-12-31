import path from 'path';
import fs from 'fs/promises';
import crypto from 'crypto';
import sharp from 'sharp';
import { env } from '../config/env';
import { badRequest } from '../utils/apiError';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
const MAX_BYTES = 8 * 1024 * 1024; // 8 MB upload limit

export function productImageDir(productId: string): string {
  return path.join(env.UPLOAD_DIR, 'products', productId);
}

/**
 * Validates, optimizes (resize + WebP) and stores an uploaded image.
 * Returns the public URL path to store in ProductImage.url.
 */
export async function saveProductImage(productId: string, buffer: Buffer, mimetype: string): Promise<string> {
  if (!ALLOWED_MIME.has(mimetype)) {
    throw badRequest('Unsupported file type. Upload JPEG, PNG, WebP or AVIF.', 'BAD_FILE_TYPE');
  }
  if (buffer.length > MAX_BYTES) {
    throw badRequest('File too large. Maximum size is 8 MB.', 'FILE_TOO_LARGE');
  }
  const dir = productImageDir(productId);
  await fs.mkdir(dir, { recursive: true });
  const filename = `${crypto.randomUUID()}.webp`;
  const filepath = path.join(dir, filename);

  await sharp(buffer)
    .rotate() // respect EXIF orientation
    .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(filepath);

  return `/uploads/products/${productId}/${filename}`;
}

/** Deletes all stored image files for a product. */
export async function deleteProductImages(productId: string): Promise<void> {
  try {
    await fs.rm(productImageDir(productId), { recursive: true, force: true });
  } catch { /* best effort */ }
}

/** Deletes a single image file referenced by a public /uploads URL. */
export async function deleteImageFile(url: string): Promise<void> {
  if (!url.startsWith('/uploads/')) return;
  const rel = url.replace(/^\/uploads\//, '');
  // Prevent path traversal.
  const safe = path.normalize(rel).replace(/^(\.\.[/\\])+/, '');
  if (safe.includes('..')) return;
  try {
    await fs.unlink(path.join(env.UPLOAD_DIR, safe));
  } catch { /* file may already be gone */ }
}
