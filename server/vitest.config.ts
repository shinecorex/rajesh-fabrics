import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'mysql://user:pass@localhost:3306/rajesh_fabrics_test',
      JWT_SECRET: 'test-secret-key-that-is-at-least-32-characters-long',
      CLIENT_URL: 'http://localhost:5173',
      OTP_CONSOLE_FALLBACK: 'true',
    },
    testTimeout: 15000,
  },
});
