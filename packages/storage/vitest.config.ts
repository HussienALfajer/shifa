import { defineConfig } from 'vitest/config';
import { TEST_LIMITS } from '../../tooling/vitest/limits.ts';

// garage.test.ts needs Docker (the pinned Garage image); the rest is pure.
export default defineConfig({
  test: {
    ...TEST_LIMITS,
    include: ['test/**/*.test.ts'],
    hookTimeout: 120_000,
  },
});
