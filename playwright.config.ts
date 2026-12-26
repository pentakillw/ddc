import fs from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const localEdgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const launchOptions = fs.existsSync(localEdgePath)
  ? { channel: 'msedge' as const }
  : {};

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 2,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
    ...launchOptions,
  },
  projects: [
    {
      name: 'mobile-390x844',
      use: {
        ...devices['Desktop Chrome'],
        ...launchOptions,
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'desktop-1440x900',
      use: {
        ...devices['Desktop Chrome'],
        ...launchOptions,
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  webServer: {
    command: 'pnpm exec next start -p 3000 -H 127.0.0.1',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
