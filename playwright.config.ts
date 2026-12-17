import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
if (existsSync('.env')) process.loadEnvFile();
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 45000,
  expect: { timeout: 7000 },
  use: {
    baseURL: process.env.BASE_URL ?? `http://127.0.0.1:${process.env.WEB_PORT || 3000}`,
    channel: process.env.PW_CHANNEL,
    extraHTTPHeaders: { 'x-no-chaos': 'true' },
    viewport: { width: 1440, height: 960 },
    trace: 'retain-on-failure',
  },
});
