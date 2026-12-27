import { createConfig } from '@shifa/eslint-config';

export default [
  { ignores: ['dist/**'] },
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
  // Solids are long flat rows of numbers, read by a place that is known to be there.
  {
    files: ['src/jaw/**'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  // Outlines of teeth: rows of numbers, not code to read.
  { files: ['src/art/shapes.ts'], rules: { 'max-lines': 'off' } },
];
