import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { forbidden, unauthorized } from '../utils/apiError';
import { prisma } from '../config/prisma';

/** Admin module keys. STAFF access is limited to modules granted via StaffPermission. */
export const ADMIN_MODULES = [
  'dashboard', 'catalog', 'inventory', 'orders', 'customers',
  'coupons', 'banners', 'settings', 'staff',
] as const;
export type AdminModule = (typeof ADMIN_MODULES)[number];

/** Default STAFF modules when no StaffPermission row exists: orders + stock only. */
const DEFAULT_STAFF_MODULES: AdminModule[] = ['dashboard', 'orders', 'inventory'];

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

/**
 * Requires admin session + membership in a specific module.
 * OWNER has full access. STAFF is limited to modules listed in their
 * StaffPermission.modules JSON; absent a record they get the default
 * ['orders', 'inventory'] set.
 */
export function requireModule(module: AdminModule) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized('Authentication required'));
    if (!req.user.adminSession) return next(forbidden('Admin session required'));
    if (req.user.role === Role.OWNER) return next();
    if (req.user.role !== Role.STAFF) return next(forbidden('Insufficient permissions'));

    try {
      const perm = await prisma.staffPermission.findUnique({ where: { userId: req.user.sub } });
      let modules: string[] = DEFAULT_STAFF_MODULES;
      if (perm?.modules) {
        try {
          const parsed = JSON.parse(perm.modules);
          if (Array.isArray(parsed)) modules = parsed.filter((m): m is string => typeof m === 'string');
        } catch { /* fall back to defaults */ }
      }
      if (!modules.includes(module)) return next(forbidden(`No access to the ${module} module`));
      next();
    } catch (e) {
      next(e);
    }
  };
}
