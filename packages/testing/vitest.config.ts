import { defineConfig } from 'vitest/config';
import { TEST_LIMITS } from '../../tooling/vitest/limits.ts';

export default defineConfig({
  // The generator tests are CPU-bound: up to 300,000 phone draws in one test.
  test: { ...TEST_LIMITS, include: ['test/**/*.test.ts'] },
});
