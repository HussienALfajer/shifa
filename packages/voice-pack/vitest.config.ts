import { defineConfig } from 'vitest/config';
import { TEST_LIMITS } from '../../tooling/vitest/limits.ts';

// Two tests check a whole pack's sound, clip by clip: 15 s alone, more beside the other suites.
export default defineConfig({
  test: { ...TEST_LIMITS, include: ['test/**/*.test.ts'], testTimeout: 180_000 },
});
