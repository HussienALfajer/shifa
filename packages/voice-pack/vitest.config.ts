import { defineConfig } from 'vitest/config';

// Two tests check a whole pack's sound, clip by clip: 15 s alone, more beside the other suites.
export default defineConfig({ test: { include: ['test/**/*.test.ts'], testTimeout: 180_000 } });
