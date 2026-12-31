import rateLimit from 'express-rate-limit';
import { isProd } from '../config/env';

const base = {
  standardHeaders: true as const,
  legacyHeaders: false as const,
  message: { error: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' },
};

/** Strict limiter for credential/OTP endpoints. */
export const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: isProd ? 30 : 100,
});

/** Very strict limiter for OTP verification attempts. */
export const otpVerifyLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: isProd ? 20 : 60,
});

/** General API limiter. */
export const apiLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: isProd ? 300 : 1000,
});
