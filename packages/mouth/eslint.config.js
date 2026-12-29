import { createConfig } from '@shifa/eslint-config';

export default [
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
  // Solids are long flat rows of numbers, read by a place that is known to be there.
  {
    files: ['src/solid/**'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
];
