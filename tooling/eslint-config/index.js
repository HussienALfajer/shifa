// Shared ESLint flat config for every TypeScript package.
// Type-aware rules catch what formatting and tsc cannot (unawaited promises, unsafe any).
// TypeScript stays on 6.0 until typescript-eslint supports 7.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import { shifaPlugin } from './rules/plugin.js';

/** Hand-written files above this length must be split. */
export const MAX_LINES = 400;

const REPO_ROOT = join(import.meta.dirname, '..', '..');
/** The only package that may import the UI library (ADR-0039). */
export const UI_ROOT = join(REPO_ROOT, 'packages', 'ui');
/** App code: raw buttons are refused here (slice A-01-06). */
export const APPS_ROOT = join(REPO_ROOT, 'apps');
const GENERATED_CSS = join(REPO_ROOT, 'packages', 'tokens', 'generated', 'css');
const TAILWIND_THEME = join(GENERATED_CSS, 'tailwind-theme.css');
const TOKENS_CSS = join(GENERATED_CSS, 'tokens.css');

/**
 * The spacing steps the token theme offers, as Tailwind names them (`4`, `0.5`): read from the
 * generated Tailwind theme of @shifa/tokens, where `--spacing-0_5` is the utility `p-0.5`.
 * @returns {Set<string>}
 */
export function spacingSteps() {
  const theme = readFileSync(TAILWIND_THEME, 'utf8');
  return new Set(
    [...theme.matchAll(/^\s*--spacing-([\w-]+):/gm)].map((m) => (m[1] ?? '').replaceAll('_', '.')),
  );
}

/**
 * The custom properties the tokens define (`--shifa-size-dialog`), from the generated stylesheet.
 * @returns {Set<string>}
 */
export function tokenNames() {
  const css = readFileSync(TOKENS_CSS, 'utf8');
  return new Set([...css.matchAll(/^\s*(--shifa-[\w-]+):/gm)].map((m) => m[1] ?? ''));
}

/** The UI rules of spec 0.4 criterion 6, for every file (ADR-0039, design-system.md). */
export function uiRules() {
  return {
    'shifa/no-physical-direction': 'error',
    'shifa/no-hardcoded-design-values': [
      'error',
      { spacing: [...spacingSteps()], tokens: [...tokenNames()] },
    ],
    'shifa/ui-sdk-only-in-ui': ['error', { uiRoot: UI_ROOT }],
    'shifa/no-ui-sdk-agent': 'error',
    'shifa/no-raw-button': ['error', { appsRoot: APPS_ROOT }],
  };
}

const DB_MESSAGE = 'Use @shifa/db (withTenant) instead of a raw database connection (ADR-0005).';
const DRIVERS = [
  'pg',
  'pg-pool',
  'pg-native',
  'postgres',
  '@neondatabase/serverless',
  '@electric-sql/pglite',
];
const DRIZZLE_DRIVERS = [
  'node-postgres',
  'postgres-js',
  'pg-proxy',
  'pglite',
  'neon-serverless',
  'neon-http',
  'vercel-postgres',
  'xata-http',
  'aws-data-api',
];
const TEST_FILES = ['test/**', 'tests/**', 'e2e/**', '**/*.test.*', '**/*.spec.*'];

/**
 * Harness entry points never allowed in production code. Package scripts (e.g. the API boot
 * check) may start the test container but get no raw owner/app handles.
 */
const BLOCKED_TEST_MODULES = {
  production: ['@shifa/db/testing', '@shifa/db/harness'],
  scripts: ['@shifa/db/testing'],
  tests: [],
};
const SCOPE_FILES = {
  production: ['**/*.{ts,tsx,mts,cts,js,mjs,cjs}'],
  scripts: ['scripts/**'],
  tests: TEST_FILES,
};

// For no-restricted-syntax: the same modules loaded with import() or require(). esquery regexes
// cannot contain "/", so / stands for it.
const S = String.raw`/`;
const RAW_DB_MODULE = new RegExp(
  [
    `^(${DRIVERS.join('|').replaceAll('/', S)})(${S}|$)`,
    `^drizzle-orm${S}(${DRIZZLE_DRIVERS.join('|')}|pg-core${S})`,
  ].join('|'),
).source;

/**
 * ADR-0005: database access goes through `withTenant()` in @shifa/db. Raw drivers and Drizzle
 * session/transaction classes are blocked outside `allowRawDb`; schema builders stay allowed.
 * `@shifa/db/testing` (raw owner/app handles) is allowed in test files only; `@shifa/db/harness`
 * (the test container) in test files and package scripts.
 * @param {string[]} allowRawDb globs (relative to the package) that may use them
 * @param {'production' | 'scripts' | 'tests'} scope which files this block covers
 */
function dbImportRestrictions(allowRawDb, scope) {
  const message = DB_MESSAGE;
  return {
    files: SCOPE_FILES[scope],
    ignores: allowRawDb,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            ...DRIVERS.map((name) => ({ name, message })),
            {
              name: 'drizzle-orm/pg-core',
              importNames: ['PgDatabase', 'PgAsyncDatabase', 'PgSession', 'PgTransaction'],
              message,
            },
            ...BLOCKED_TEST_MODULES[scope].map((name) => ({
              name,
              message: `${name} is for tests only.`,
            })),
          ],
          patterns: [
            { group: DRIVERS.map((d) => `${d}/*`), message },
            {
              group: DRIZZLE_DRIVERS.flatMap((d) => [`drizzle-orm/${d}`, `drizzle-orm/${d}/*`]),
              message,
            },
            { group: ['drizzle-orm/pg-core/*'], message },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: `ImportExpression[source.value=/${RAW_DB_MODULE}/]`, message },
        {
          selector: `CallExpression[callee.name='require'][arguments.0.value=/${RAW_DB_MODULE}/]`,
          message,
        },
        {
          // createRequire(import.meta.url)('pg')
          selector: `CallExpression[callee.type='CallExpression'][arguments.0.value=/${RAW_DB_MODULE}/]`,
          message,
        },
        // import('@shifa/db/testing') and require() of it, where a static import is refused.
        ...BLOCKED_TEST_MODULES[scope].flatMap((name) => [
          {
            selector: `ImportExpression[source.value='${name}']`,
            message: `${name} is for tests only.`,
          },
          {
            selector: `CallExpression[arguments.0.value='${name}']`,
            message: `${name} is for tests only.`,
          },
        ]),
      ],
    },
  };
}

/**
 * ADR-0003: modules under `<root>/modules/` import each other only through index.ts, and
 * `<root>/platform/` and `<root>/access/` never import a module.
 * @param {string} tsconfigRootDir
 * @param {{ root: string } | undefined} options
 */
function moduleBoundaries(tsconfigRootDir, options) {
  if (!options) return [];
  return [
    {
      files: [`${options.root}/**/*.{ts,tsx,mts,cts,js,mjs,cjs}`],
      plugins: { shifa: shifaPlugin },
      rules: {
        'shifa/module-boundaries': ['error', { srcRoot: join(tsconfigRootDir, options.root) }],
      },
    },
  ];
}

/**
 * @param {{ tsconfigRootDir: string, allowRawDb?: string[], moduleBoundaries?: { root: string }, money?: string[] }} options
 *   allowRawDb: only @shifa/db passes this (its src/ and test-harness/).
 *   moduleBoundaries: only @shifa/api passes this (`{ root: 'src' }`).
 *   money: the package's money code (slice A-06-02), where `shifa/no-float-money` refuses floats.
 */
export function createConfig({
  tsconfigRootDir,
  allowRawDb = [],
  moduleBoundaries: boundaries,
  money = [],
}) {
  return defineConfig(
    {
      ignores: [
        'dist/**',
        'coverage/**',
        'storybook-static/**',
        '.vitest/**',
        '**/*.generated.*',
        '**/generated/**',
      ],
    },
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    tseslint.configs.stylisticTypeChecked,
    {
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      linterOptions: { reportUnusedDisableDirectives: 'error' },
      rules: {
        '@typescript-eslint/no-floating-promises': 'error',
        '@typescript-eslint/no-misused-promises': 'error',
        '@typescript-eslint/switch-exhaustiveness-check': 'error',
        '@typescript-eslint/consistent-type-imports': 'error',
        'max-lines': ['error', { max: MAX_LINES, skipBlankLines: true, skipComments: true }],
        'no-console': 'error',
        eqeqeq: ['error', 'always'],
      },
    },
    // Later blocks win for files they share (a test under scripts/ is a test).
    dbImportRestrictions(allowRawDb, 'production'),
    dbImportRestrictions(allowRawDb, 'scripts'),
    dbImportRestrictions(allowRawDb, 'tests'),
    {
      files: ['**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'],
      plugins: { shifa: shifaPlugin },
      rules: uiRules(),
    },
    // Slice A-06-02 (BIL-01): money code never computes with floats; tests may (a seeded draw).
    ...(money.length > 0
      ? [
          {
            files: money,
            ignores: TEST_FILES,
            plugins: { shifa: shifaPlugin },
            rules: { 'shifa/no-float-money': 'error' },
          },
        ]
      : []),
    // Test fixtures draw geometry on purpose (a popup on the physical left, a 256 px column);
    // the import rules still apply to tests.
    {
      files: TEST_FILES,
      rules: {
        'shifa/no-physical-direction': 'off',
        'shifa/no-hardcoded-design-values': 'off',
      },
    },
    ...moduleBoundaries(tsconfigRootDir, boundaries),
    {
      files: ['**/*.js', '**/*.mjs'],
      extends: [tseslint.configs.disableTypeChecked],
    },
  );
}
