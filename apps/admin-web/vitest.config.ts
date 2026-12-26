import { defineConfig } from 'vitest/config';
import { TEST_LIMITS } from '../../tooling/vitest/limits.ts';

// Node only: the production build test builds the app with Vite into a temporary folder.
export default defineConfig({
  test: { ...TEST_LIMITS, include: ['test/**/*.test.ts'], environment: 'node' },
});
