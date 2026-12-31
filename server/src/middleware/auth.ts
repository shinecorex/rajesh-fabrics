import { Request, Response, NextFunction } from 'express';
import { verifyToken, JwtPayload } from '../utils/jwt';
import { env } from '../config/env';
import { unauthorized } from '../utils/apiError';
import { prisma } from '../config/prisma';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: JwtPayload & { isActive?: boolean };
    }
  }
}

export function setAuthCookie(res: Response, token: string) {
  res.cookie(env.COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res: Response) {
  res.clearCookie(env.COOKIE_NAME, { path: '/' });
}

/** Populates req.user from the JWT cookie if present and valid. */
export async function attachUser(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[env.COOKIE_NAME];
  if (token) {
    const payload = verifyToken(token);
    if (payload) {
      // Confirm the account still exists and is active. DB failures degrade
      // to "unauthenticated" rather than crashing the request.
      try {
        const user = await prisma.user.findUnique({
          where: { id: payload.sub },
          select: { isActive: true },
        });
        if (user?.isActive) {
          req.user = { ...payload, isActive: true };
        }
      } catch {
        // leave req.user unset
      }
    }
  }
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(unauthorized('Authentication required'));
  next();
}
