import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { forbidden, unauthorized } from '../utils/apiError';

/** Requires the authenticated user to have one of the given roles. */
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized('Authentication required'));
    if (!roles.includes(req.user.role)) return next(forbidden('Insufficient permissions'));
    next();
  };
}

/**
 * Admin endpoints require a non-customer role AND a token issued through the
 * admin OTP login flow (adminSession claim). Customer password logins never
 * produce adminSession tokens.
 */
export function requireAdmin(...roles: Role[]) {
  const allowed = roles.length ? roles : [Role.OWNER, Role.STAFF];
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized('Authentication required'));
    if (!req.user.adminSession) return next(forbidden('Admin session required'));
    if (!allowed.includes(req.user.role)) return next(forbidden('Insufficient permissions'));
    next();
  };
}
