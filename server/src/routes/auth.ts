import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { validateBody } from '../middleware/validate';
import { authLimiter, otpVerifyLimiter } from '../middleware/rateLimit';
import { requireAuth, setAuthCookie, clearAuthCookie } from '../middleware/auth';
import { requestAndSendOtp, verifyOtp } from '../services/otpService';
import { hashPassword, verifyPassword, isStrongPassword } from '../utils/password';
import { signToken } from '../utils/jwt';
import { badRequest, conflict, unauthorized, notFound } from '../utils/apiError';
import { Role } from '@prisma/client';

export const authRouter = Router();

const emailSchema = z.string().trim().toLowerCase().email('Invalid email address');
const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .refine(isStrongPassword, 'Password must contain letters and numbers');
const otpSchema = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code');

const publicUser = {
  id: true, name: true, email: true, phone: true, role: true,
  emailVerified: true, createdAt: true,
} as const;

function issueSession(res: import('express').Response, user: { id: string; email: string; role: Role }, adminSession = false) {
  const token = signToken({ sub: user.id, email: user.email, role: user.role, adminSession: adminSession || undefined });
  setAuthCookie(res, token);
}

// ---------- Registration ----------

authRouter.post('/register', authLimiter, validateBody(z.object({
  name: z.string().trim().min(2, 'Name is required').max(100),
  email: emailSchema,
  phone: z.string().trim().max(20).optional(),
})), async (req, res, next) => {
  try {
    const { name, email, phone } = req.body;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing?.emailVerified) {
      throw conflict('An account with this email already exists', 'EMAIL_TAKEN');
    }
    // Create (or reuse) an unverified account, then send the OTP.
    const user = existing
      ? await prisma.user.update({ where: { id: existing.id }, data: { name, phone: phone ?? existing.phone } })
      : await prisma.user.create({ data: { name, email, phone, role: Role.CUSTOMER } });

    const { devCode } = await requestAndSendOtp(email, 'REGISTER', user.id);
    res.status(201).json({ message: 'Verification code sent to your email', email, ...(devCode ? { devCode } : {}) });
  } catch (e) { next(e); }
});

authRouter.post('/verify-register', otpVerifyLimiter, validateBody(z.object({
  email: emailSchema,
  otp: otpSchema,
  password: passwordSchema,
})), async (req, res, next) => {
  try {
    const { email, otp, password } = req.body;
    const { userId } = await verifyOtp(email, 'REGISTER', otp);
    const user = userId
      ? await prisma.user.findUnique({ where: { id: userId } })
      : await prisma.user.findUnique({ where: { email } });
    if (!user) throw notFound('Account not found. Please register again.');

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(password), emailVerified: true },
      select: publicUser,
    });
    issueSession(res, updated);
    res.json({ user: updated });
  } catch (e) { next(e); }
});

// ---------- Login (password) ----------

authRouter.post('/login', authLimiter, validateBody(z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
})), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user?.passwordHash || !user.isActive) throw unauthorized('Invalid email or password');
    if (!user.emailVerified) throw badRequest('Please verify your email before logging in', 'EMAIL_NOT_VERIFIED');
    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) throw unauthorized('Invalid email or password');

    issueSession(res, user);
    res.json({ user: publicUserSelect(user) });
  } catch (e) { next(e); }
});

function publicUserSelect(u: { id: string; name: string; email: string; phone: string | null; role: Role; emailVerified: boolean; createdAt: Date }) {
  return { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, emailVerified: u.emailVerified, createdAt: u.createdAt };
}

// ---------- Login (email OTP) ----------

authRouter.post('/login-otp/request', authLimiter, validateBody(z.object({ email: emailSchema })), async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    // Do not reveal whether the account exists.
    if (!user || !user.isActive || !user.emailVerified) {
      return res.json({ message: 'If an account exists, a code has been sent.' });
    }
    const { devCode } = await requestAndSendOtp(email, 'LOGIN', user.id);
    res.json({ message: 'If an account exists, a code has been sent.', ...(devCode ? { devCode } : {}) });
  } catch (e) { next(e); }
});

authRouter.post('/login-otp/verify', otpVerifyLimiter, validateBody(z.object({
  email: emailSchema,
  otp: otpSchema,
})), async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const { userId } = await verifyOtp(email, 'LOGIN', otp);
    const user = userId
      ? await prisma.user.findUnique({ where: { id: userId } })
      : await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive || !user.emailVerified) throw unauthorized('Invalid or expired code');
    issueSession(res, user);
    res.json({ user: publicUserSelect(user) });
  } catch (e) { next(e); }
});

// ---------- Forgot / reset password ----------

authRouter.post('/forgot-password/request', authLimiter, validateBody(z.object({ email: emailSchema })), async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (user?.isActive && user.passwordHash) {
      const { devCode } = await requestAndSendOtp(email, 'FORGOT_PASSWORD', user.id);
      return res.json({ message: 'If an account exists, a reset code has been sent.', ...(devCode ? { devCode } : {}) });
    }
    res.json({ message: 'If an account exists, a reset code has been sent.' });
  } catch (e) { next(e); }
});

authRouter.post('/forgot-password/reset', otpVerifyLimiter, validateBody(z.object({
  email: emailSchema,
  otp: otpSchema,
  password: passwordSchema,
})), async (req, res, next) => {
  try {
    const { email, otp, password } = req.body;
    const { userId } = await verifyOtp(email, 'FORGOT_PASSWORD', otp);
    const user = userId
      ? await prisma.user.findUnique({ where: { id: userId } })
      : await prisma.user.findUnique({ where: { email } });
    if (!user) throw notFound('Account not found');
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(password) },
    });
    res.json({ message: 'Password updated. You can now log in.' });
  } catch (e) { next(e); }
});

// ---------- Session ----------

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Logged out' });
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.sub },
      select: { ...publicUser, isActive: true },
    });
    if (!user) throw unauthorized();
    res.json({ user });
  } catch (e) { next(e); }
});
