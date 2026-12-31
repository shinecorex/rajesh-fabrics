import { Request, Response, NextFunction } from 'express';

export class ApiError extends Error {
  statusCode: number;
  code?: string;
  constructor(statusCode: number, message: string, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const badRequest = (msg: string, code?: string) => new ApiError(400, msg, code);
export const unauthorized = (msg = 'Unauthorized', code?: string) => new ApiError(401, msg, code);
export const forbidden = (msg = 'Forbidden', code?: string) => new ApiError(403, msg, code);
export const notFound = (msg = 'Not found', code?: string) => new ApiError(404, msg, code);
export const conflict = (msg: string, code?: string) => new ApiError(409, msg, code);
export const tooMany = (msg = 'Too many requests', code?: string) => new ApiError(429, msg, code);

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({ error: err.message, code: err.code });
  }
  // Multer errors (file too large, bad type, etc.)
  if (typeof err === 'object' && err !== null && (err as { name?: string }).name === 'MulterError') {
    return res.status(400).json({ error: (err as Error).message, code: 'UPLOAD_ERROR' });
  }
  if (err instanceof Error && err.message.startsWith('Only JPEG')) {
    return res.status(400).json({ error: err.message, code: 'BAD_FILE_TYPE' });
  }
  // Prisma unique constraint
  if (typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002') {
    return res.status(409).json({ error: 'A record with this value already exists', code: 'DUPLICATE' });
  }
  // eslint-disable-next-line no-console
  console.error('[error]', err);
  return res.status(500).json({ error: 'Internal server error' });
}
