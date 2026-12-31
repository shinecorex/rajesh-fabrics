import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { hashPassword } from '../src/utils/password';
import { Role } from '@prisma/client';

// Mock Prisma — auth flow tests run without a database.
const userStore = new Map<string, any>();
const otpStore: any[] = [];

vi.mock('../src/config/prisma', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async ({ where }: any) => {
        if (where.email) return userStore.get(where.email) ?? null;
        if (where.id) {
          for (const u of userStore.values()) if (u.id === where.id) return u;
        }
        return null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const u = { id: `u_${userStore.size + 1}`, createdAt: new Date(), updatedAt: new Date(), isActive: true, emailVerified: false, ...data };
        userStore.set(u.email, u);
        return u;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        let u: any;
        if (where.email) u = userStore.get(where.email);
        else for (const x of userStore.values()) if (x.id === where.id) u = x;
        Object.assign(u, data);
        return u;
      }),
    },
    emailOTP: {
      count: vi.fn(async () => 0),
      findFirst: vi.fn(async () => null),
      create: vi.fn(async ({ data }: any) => {
        const o = { id: `otp_${otpStore.length + 1}`, attempts: 0, maxAttempts: 5, consumedAt: null, createdAt: new Date(), ...data };
        otpStore.push(o);
        return o;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const o = otpStore.find((x) => x.id === where.id)!;
        if (data.attempts?.increment) o.attempts += data.attempts.increment;
        else Object.assign(o, data);
        return o;
      }),
      updateMany: vi.fn(async () => ({ count: 0 })),
    },
  },
}));

// Avoid real SMTP/console noise.
vi.mock('../src/config/mailer', () => ({
  sendMail: vi.fn(async () => ({ delivered: false })),
  smtpConfigured: vi.fn(() => false),
}));

const app = createApp();

beforeEach(() => {
  userStore.clear();
  otpStore.length = 0;
});

describe('login', () => {
  it('rejects wrong password', async () => {
    userStore.set('a@b.com', {
      id: 'u1', name: 'A', email: 'a@b.com', phone: null, role: Role.CUSTOMER,
      passwordHash: await hashPassword('Passw0rd'), emailVerified: true, isActive: true,
      createdAt: new Date(), updatedAt: new Date(),
    });
    const res = await request(app).post('/api/auth/login').send({ email: 'a@b.com', password: 'WrongPass1' });
    expect(res.status).toBe(401);
  });

  it('rejects unverified email', async () => {
    userStore.set('b@b.com', {
      id: 'u2', name: 'B', email: 'b@b.com', phone: null, role: Role.CUSTOMER,
      passwordHash: await hashPassword('Passw0rd'), emailVerified: false, isActive: true,
      createdAt: new Date(), updatedAt: new Date(),
    });
    const res = await request(app).post('/api/auth/login').send({ email: 'b@b.com', password: 'Passw0rd' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('logs in with correct credentials and sets httpOnly cookie', async () => {
    userStore.set('c@b.com', {
      id: 'u3', name: 'C', email: 'c@b.com', phone: null, role: Role.CUSTOMER,
      passwordHash: await hashPassword('Passw0rd'), emailVerified: true, isActive: true,
      createdAt: new Date(), updatedAt: new Date(),
    });
    const res = await request(app).post('/api/auth/login').send({ email: 'c@b.com', password: 'Passw0rd' });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('c@b.com');
    const cookie = res.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toContain('HttpOnly');
  });
});

describe('admin authorization', () => {
  it('customer cannot access admin endpoints', async () => {
    userStore.set('cust@b.com', {
      id: 'u9', name: 'Cust', email: 'cust@b.com', phone: null, role: Role.CUSTOMER,
      passwordHash: await hashPassword('Passw0rd'), emailVerified: true, isActive: true,
      createdAt: new Date(), updatedAt: new Date(),
    });
    // Even with a valid customer session cookie, admin route must reject.
    const login = await request(app).post('/api/auth/login').send({ email: 'cust@b.com', password: 'Passw0rd' });
    const cookie = login.headers['set-cookie'][0].split(';')[0];
    const res = await request(app).get('/api/admin/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(403);
  });
});
