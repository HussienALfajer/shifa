import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import { TEST_LIMITS } from '../../tooling/vitest/limits.ts';

// Two projects: `node` for what is worked out, `browser` for the drawings, in Chromium with its
// software graphics (no graphics card on CI).
export default defineConfig({
  test: {
    projects: [
      { test: { ...TEST_LIMITS, name: 'node', include: ['test/**/*.test.ts'] } },
      {
        plugins: [react(), tailwindcss()],
        optimizeDeps: {
          include: [
            'three',
            'three/examples/jsm/environments/RoomEnvironment.js',
            'react-dom/client',
            'axe-core',
          ],
        },
        test: {
          ...TEST_LIMITS,
          name: 'browser',
          // One at a time: they draw on the processor, and one of them measures.
          fileParallelism: false,
          include: ['test/**/*.test.tsx'],
          setupFiles: ['./test/setup.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({
              launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] },
            }),
            instances: [{ browser: 'chromium' }],
            viewport: { width: 1280, height: 800 },
          },
        },
      },
    ],
  },
});
