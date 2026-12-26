// Vitest preset for tests against PostgreSQL. Other packages use it as one of their projects:
//   projects: [dbTestProject({ include: ['test/db/**/*.test.ts'] })]
// Needs Docker; see packages/db/CLAUDE.md.
import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig, type TestProjectInlineConfiguration } from 'vitest/config';
import { TEST_LIMITS } from '../../tooling/vitest/limits.ts';

const harness = (file: string) => fileURLToPath(new URL(`./test-harness/${file}`, import.meta.url));

export function dbTestProject(
  options: { name?: string; include?: string[]; exclude?: string[] } = {},
): TestProjectInlineConfiguration {
  return {
    test: {
      ...TEST_LIMITS,
      name: options.name ?? 'db',
      include: options.include ?? ['test/**/*.test.ts'],
      exclude: [...configDefaults.exclude, ...(options.exclude ?? [])],
      globalSetup: [harness('globalSetup.ts')],
      setupFiles: [harness('setup.ts')],
    },
  };
}

export default defineConfig(dbTestProject());
