import { createConfig } from '@shifa/eslint-config';

export default [
  ...createConfig({
    tsconfigRootDir: import.meta.dirname,
    moduleBoundaries: { root: 'src' },
    // Vitals and their ranges are exact decimals too (A-07-03).
    money: [
      'src/modules/billing/**',
      'src/modules/clinical/vital*.ts',
      'src/modules/clinical/clinical-settings.service.ts',
    ],
  }),
  {
    // Nest modules are decorated classes with no members (or only static register()).
    rules: {
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
    },
  },
];
