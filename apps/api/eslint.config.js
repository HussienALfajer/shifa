import { createConfig } from '@shifa/eslint-config';

export default [
  ...createConfig({
    tsconfigRootDir: import.meta.dirname,
    moduleBoundaries: { root: 'src' },
    money: ['src/modules/billing/**'],
  }),
  {
    // Nest modules are decorated classes with no members (or only static register()).
    rules: {
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
    },
  },
];
