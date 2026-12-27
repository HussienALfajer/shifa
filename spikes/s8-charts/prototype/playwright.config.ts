import { defineConfig } from '@playwright/test';

// Run by hand after a build: `pnpm --filter @shifa-spike/s8-charts run test:session`.
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
export default defineConfig({
  testDir: './e2e',
  timeout: 180_000,
  workers: 2,
  fullyParallel: true,
  reporter: 'list',
  use: {
    locale: 'ar-SY',
    trace: 'off',
    actionTimeout: 40_000,
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: { args },
  },
  projects: [
    { name: 'laptop', use: { viewport: { width: 1366, height: 768 } } },
    { name: 'tablet', use: { viewport: { width: 800, height: 1180 }, hasTouch: true } },
  ],
});
