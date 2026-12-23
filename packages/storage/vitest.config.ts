import { defineConfig } from 'vitest/config';

// garage.test.ts needs Docker (the pinned Garage image); the rest is pure.
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
