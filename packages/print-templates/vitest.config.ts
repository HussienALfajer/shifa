import { defineConfig } from 'vitest/config';

// The goldens and the parity test need Docker (the pinned Gotenberg image) and, for the browser's
// side, the Chromium of the pinned Playwright; the rest is pure.
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    hookTimeout: 180_000,
    testTimeout: 60_000,
  },
});
