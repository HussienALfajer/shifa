import { defineConfig } from 'vitest/config';
import { TEST_LIMITS } from '../../tooling/vitest/limits.ts';

export default defineConfig({
  test: {
    ...TEST_LIMITS,
    include: ['test/**/*.test.ts'],
    // test/*.test-d.ts are type-level tests: tsc checks them, Vitest reports them.
    typecheck: {
      enabled: true,
      include: ['test/**/*.test-d.ts'],
      tsconfig: './tsconfig.json',
    },
  },
});
