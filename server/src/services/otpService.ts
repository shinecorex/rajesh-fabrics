import { OtpPurpose } from '@prisma/client';
import { prisma } from '../config/prisma';
import { generateOtp, hashOtp, verifyOtpHash } from '../utils/otp';
import { badRequest, tooMany, unauthorized } from '../utils/apiError';
import { sendMail, smtpConfigured } from '../config/mailer';
import { isProd } from '../config/env';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_VERIFY_ATTEMPTS = 5;
const RESEND_WINDOW_MS = 15 * 60 * 1000;
const MAX_ISSUES_PER_WINDOW = 5;
const RESEND_COOLDOWN_MS = 60 * 1000;

export interface IssuedOtp {
  otpId: string;
  /** Plaintext code — server-side only, used to send the email. Never sent to clients. */
  code: string;
}

function otpEmailHtml(code: string, purpose: OtpPurpose): string {
  const titles: Record<OtpPurpose, string> = {
    REGISTER: 'Verify your email',
    LOGIN: 'Your login code',
    FORGOT_PASSWORD: 'Reset your password',
    ADMIN_LOGIN: 'Admin sign-in code',
  };
  return `
    <div style="font-family:Georgia,serif;max-width:480px;margin:auto;padding:24px">
      <h2 style="color:#1e2a4a">${titles[purpose]}</h2>
      <p>Your verification code is:</p>
      <p style="font-size:32px;letter-spacing:8px;font-weight:bold;color:#b08d3e">${code}</p>
      <p style="color:#666">This code expires in 10 minutes. If you did not request it, ignore this email.</p>
      <p style="color:#999;font-size:12px">— Rajesh Fabrics, Hyderabad</p>
    </div>`;
}

const subjects: Record<OtpPurpose, string> = {
  REGISTER: 'Verify your Rajesh Fabrics account',
  LOGIN: 'Your Rajesh Fabrics login code',
  FORGOT_PASSWORD: 'Reset your Rajesh Fabrics password',
  ADMIN_LOGIN: 'Rajesh Fabrics admin sign-in code',
};

/**
 * Creates a new OTP for (email, purpose), enforcing resend limits and
 * cooldown, and invalidates previous unconsumed OTPs for that pair.
 */
export async function issueOtp(email: string, purpose: OtpPurpose, userId?: string): Promise<IssuedOtp> {
  const normalized = email.toLowerCase().trim();
  const now = new Date();

  const recentCount = await prisma.emailOTP.count({
    where: {
      email: normalized,
      purpose,
      createdAt: { gt: new Date(now.getTime() - RESEND_WINDOW_MS) },
    },
  });
  if (recentCount >= MAX_ISSUES_PER_WINDOW) {
    throw tooMany('Too many codes requested. Please try again later.', 'OTP_RESEND_LIMIT');
  }

  const latest = await prisma.emailOTP.findFirst({
    where: { email: normalized, purpose, consumedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  if (latest && now.getTime() - latest.createdAt.getTime() < RESEND_COOLDOWN_MS) {
    const wait = Math.ceil((RESEND_COOLDOWN_MS - (now.getTime() - latest.createdAt.getTime())) / 1000);
    throw tooMany(`Please wait ${wait}s before requesting a new code.`, 'OTP_COOLDOWN');
  }

  const code = generateOtp();
  const codeHash = await hashOtp(code);

  const otp = await prisma.emailOTP.create({
    data: {
      email: normalized,
      purpose,
      codeHash,
      expiresAt: new Date(now.getTime() + OTP_TTL_MS),
      userId: userId ?? null,
    },
  });

  await prisma.emailOTP.updateMany({
    where: { email: normalized, purpose, consumedAt: null, id: { not: otp.id } },
    data: { consumedAt: now },
  });

  return { otpId: otp.id, code };
}

/**
 * Issues and delivers an OTP. In non-production without SMTP, returns the
 * code so the API layer can expose it as `devCode` for local development.
 */
export async function requestAndSendOtp(
  email: string,
  purpose: OtpPurpose,
  userId?: string,
): Promise<{ devCode?: string }> {
  const { code } = await issueOtp(email, purpose, userId);
  if (smtpConfigured()) {
    await sendMail(email, subjects[purpose], `Your verification code is ${code}. It expires in 10 minutes.`, otpEmailHtml(code, purpose));
    return {};
  }
  if (isProd) throw new Error('SMTP is not configured');
  // eslint-disable-next-line no-console
  console.warn(`[otp] SMTP not configured — ${purpose} code for ${email}: ${code}`);
  return { devCode: code };
}

/**
 * Verifies an OTP. On success the OTP is consumed. Wrong codes increment the
 * attempt counter; after maxAttempts the OTP is invalidated.
 */
export async function verifyOtp(email: string, purpose: OtpPurpose, code: string): Promise<{ userId: string | null }> {
  const normalized = email.toLowerCase().trim();
  const otp = await prisma.emailOTP.findFirst({
    where: { email: normalized, purpose, consumedAt: null },
    orderBy: { createdAt: 'desc' },
  });

  if (!otp || otp.expiresAt < new Date()) {
    throw unauthorized('Invalid or expired code. Please request a new one.', 'OTP_INVALID');
  }
  if (otp.attempts >= otp.maxAttempts) {
    await prisma.emailOTP.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
    throw unauthorized('Too many incorrect attempts. Please request a new code.', 'OTP_LOCKED');
  }

  const ok = await verifyOtpHash(code.trim(), otp.codeHash);
  if (!ok) {
    const updated = await prisma.emailOTP.update({
      where: { id: otp.id },
      data: { attempts: { increment: 1 } },
    });
    if (updated.attempts >= updated.maxAttempts) {
      await prisma.emailOTP.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
      throw unauthorized('Too many incorrect attempts. Please request a new code.', 'OTP_LOCKED');
    }
    throw badRequest('Incorrect code. Please try again.', 'OTP_WRONG');
  }

  await prisma.emailOTP.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
  return { userId: otp.userId };
}
