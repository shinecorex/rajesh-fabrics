import nodemailer, { Transporter } from 'nodemailer';
import { env, isProd } from './env';

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (transporter) return transporter;
  if (!env.SMTP_HOST || !env.SMTP_USER) return null;
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return transporter;
}

export function smtpConfigured(): boolean {
  return getTransporter() !== null;
}

export async function sendMail(to: string, subject: string, text: string, html?: string) {
  const t = getTransporter();
  if (!t) {
    if (isProd || !env.OTP_CONSOLE_FALLBACK) {
      throw new Error('SMTP is not configured');
    }
    // Development fallback: never log secrets in production; OTP delivery
    // failures surface to the caller so flows can degrade gracefully.
    // eslint-disable-next-line no-console
    console.warn(`[mailer] SMTP not configured. Email to ${to} not sent. Subject: ${subject}`);
    return { delivered: false as const };
  }
  await t.sendMail({ from: env.SMTP_FROM, to, subject, text, html });
  return { delivered: true as const };
}
