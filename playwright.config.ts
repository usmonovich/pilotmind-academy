import { defineConfig, devices } from '@playwright/test'
const url = process.env.E2E_URL ?? 'http://localhost:4173/pilotmind-academy/'
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  use: { baseURL: url },
  webServer: process.env.E2E_URL ? undefined : { command: 'npm run preview', url, reuseExistingServer: true },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
})
