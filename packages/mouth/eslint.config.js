import { createConfig } from '@shifa/eslint-config';

export default [
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
  // Solids are long flat rows of numbers, read by a place that is known to be there.
  {
    files: ['src/solid/**'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  // Run by hand on Node; a part of it runs in the page it opens.
  {
    files: ['scripts/**'],
    languageOptions: {
      globals: { process: 'readonly', console: 'readonly', Buffer: 'readonly', btoa: 'readonly' },
    },
    rules: { 'no-console': 'off' },
  },
];
