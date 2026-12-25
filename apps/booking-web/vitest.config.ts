import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.{ts,tsx}'],
    environment: 'node',
    globalSetup: ['test/build.ts'],
    // Five of the files each drive a browser and a server of their own: more at once, and a page on a
    // CI machine waits longer for its answer than it is patient.
    maxWorkers: 2,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
