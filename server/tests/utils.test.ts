import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { isStrongPassword } from '../src/utils/password';
import { generateOtp } from '../src/utils/otp';

describe('password policy', () => {
  it('rejects weak passwords', () => {
    expect(isStrongPassword('short1')).toBe(false);
    expect(isStrongPassword('allletters')).toBe(false);
    expect(isStrongPassword('12345678')).toBe(false);
    expect(isStrongPassword('')).toBe(false);
  });
  it('accepts strong passwords', () => {
    expect(isStrongPassword('Passw0rd')).toBe(true);
    expect(isStrongPassword('mySecret99')).toBe(true);
  });
});

describe('otp generation', () => {
  it('produces 6-digit codes', () => {
    for (let i = 0; i < 50; i++) {
      expect(generateOtp()).toMatch(/^\d{6}$/);
    }
  });
});

describe('health endpoint', () => {
  const app = createApp();
  it('responds with status payload', async () => {
    const res = await request(app).get('/api/health');
    // DB may be unreachable in CI; either 200 or 503 is acceptable.
    expect([200, 503]).toContain(res.status);
    expect(res.body).toHaveProperty('status');
    expect(res.body).toHaveProperty('database');
  });
});

describe('auth validation', () => {
  const app = createApp();
  it('rejects invalid email on register', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', email: 'not-an-email' });
    expect(res.status).toBe(400);
  });
  it('rejects short OTP on verify', async () => {
    const res = await request(app)
      .post('/api/auth/verify-register')
      .send({ email: 'a@b.com', otp: '123', password: 'Passw0rd' });
    expect(res.status).toBe(400);
  });
  it('rejects weak password on register verify', async () => {
    const res = await request(app)
      .post('/api/auth/verify-register')
      .send({ email: 'a@b.com', otp: '123456', password: 'weak' });
    expect(res.status).toBe(400);
  });
  it('logout clears session', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(200);
  });
  it('me requires auth', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});
