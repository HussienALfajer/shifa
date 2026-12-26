import { defineConfig } from 'vitest/config';
import { TEST_LIMITS } from '../../tooling/vitest/limits.ts';

export default defineConfig({
  test: {
    ...TEST_LIMITS,
    include: ['test/**/*.test.{ts,tsx}'],
    environment: 'node',
    globalSetup: ['test/build.ts'],
    // Five of the files each drive a browser and a server of their own: more at once, and a page on a
    // CI machine waits longer for its answer than it is patient.
    maxWorkers: 2,
  },
});
