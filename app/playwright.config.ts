import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 20_000,
  fullyParallel: true,
  workers: 4,
  use: { actionTimeout: 5_000, baseURL: 'http://localhost:4173/laixe/', locale: 'vi-VN' },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173/laixe/', reuseExistingServer: false },
  projects: [
    { name: 'webkit-iphone', use: { ...devices['iPhone 14'] } },
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'] } },
  ],
});
