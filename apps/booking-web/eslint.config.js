import { createConfig } from '@shifa/eslint-config';

export default [
  { ignores: ['.next/**', 'next-env.d.ts'] },
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
];
