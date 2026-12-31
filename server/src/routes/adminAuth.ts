import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { validateBody } from '../middleware/validate';
import { authLimiter, otpVerifyLimiter } from '../middleware/rateLimit';
import { requireAuth, setAuthCookie, clearAuthCookie } from '../middleware/auth';
import { requireAdmin } from '../middleware/rbac';
import { requestAndSendOtp, verifyOtp } from '../services/otpService';
import { verifyPassword } from '../utils/password';
import { signToken } from '../utils/jwt';
import { unauthorized, badRequest, forbidden } from '../utils/apiError';
import { Role, OtpPurpose } from '@prisma/client';

export const adminAuthRouter = Router();

const emailSchema = z.string().trim().toLowerCase().email('Invalid email address');
const otpSchema = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code');

/**
 * Step 1 of admin login: verify email+password, then send an ADMIN_LOGIN OTP.
 * Only OWNER/STAFF accounts can proceed.
 */
adminAuthRouter.post('/login', authLimiter, validateBody(z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
})), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user?.passwordHash || !user.isActive) throw unauthorized('Invalid credentials');
    if (user.role === Role.CUSTOMER) throw forbidden('This account does not have admin access');
    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) throw unauthorized('Invalid credentials');

    const { devCode } = await requestAndSendOtp(email, OtpPurpose.ADMIN_LOGIN, user.id);
    res.json({
      message: 'Verification code sent to your email',
      otpRequired: true,
      ...(devCode ? { devCode } : {}),
    });
  } catch (e) { next(e); }
});

/** Step 2: verify the OTP and issue an admin-session JWT. */
adminAuthRouter.post('/verify-otp', otpVerifyLimiter, validateBody(z.object({
  email: emailSchema,
  otp: otpSchema,
})), async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const { userId } = await verifyOtp(email, OtpPurpose.ADMIN_LOGIN, otp);
    const user = userId
      ? await prisma.user.findUnique({ where: { id: userId } })
      : await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive || user.role === Role.CUSTOMER) {
      throw badRequest('Admin verification failed');
    }
    const token = signToken({ sub: user.id, email: user.email, role: user.role, adminSession: true });
    setAuthCookie(res, token);
    res.json({
      user: {
        id: user.id, name: user.name, email: user.email,
        role: user.role, emailVerified: user.emailVerified,
      },
    });
  } catch (e) { next(e); }
});

adminAuthRouter.get('/me', requireAuth, requireAdmin(), async (req, res) => {
  res.json({ user: { id: req.user!.sub, email: req.user!.email, role: req.user!.role } });
});

adminAuthRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Logged out' });
});
