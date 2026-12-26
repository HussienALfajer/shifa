import { defineConfig } from 'vitest/config';
import { TEST_LIMITS } from '../../tooling/vitest/limits.ts';

export default defineConfig({
  test: { ...TEST_LIMITS, include: ['test/**/*.test.ts'] },
});
