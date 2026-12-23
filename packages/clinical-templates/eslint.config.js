import { createConfig } from '@shifa/eslint-config';

export default createConfig({
  tsconfigRootDir: import.meta.dirname,
  // Vitals are exact decimals too (A-07-03).
  money: ['src/vitals.ts', 'src/vital-ranges.ts'],
});
