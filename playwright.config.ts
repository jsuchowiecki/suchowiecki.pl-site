import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const ci = !!process.env['CI'];

// Firefox does not start on macOS when it cannot create its folder in ~/Library, so it gets its own home.
const firefoxHome = join(tmpdir(), 'playwright-firefox-home');
for (const folder of ['Application Support', 'Caches']) {
  mkdirSync(join(firefoxHome, 'Library', folder), { recursive: true });
}

export default defineConfig({
  testDir: 'tests',
  forbidOnly: ci,
  fullyParallel: true,
  retries: 0,
  reporter: ci ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:4322', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        launchOptions: { env: { ...process.env, CFFIXED_USER_HOME: firefoxHome } },
      },
    },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: 'npm run preview -- --port 4322 --ignore-lock',
    url: 'http://localhost:4322/',
    reuseExistingServer: false,
  },
});
