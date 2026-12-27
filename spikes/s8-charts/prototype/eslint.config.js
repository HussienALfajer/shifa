import { createConfig } from '@shifa/eslint-config';

export default [
  { ignores: ['dist/**'] },
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
  // Outlines of teeth: rows of numbers, not code to read.
  { files: ['src/art/shapes.ts'], rules: { 'max-lines': 'off' } },
];
