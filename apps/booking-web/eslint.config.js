import { createConfig } from '@shifa/eslint-config';

export default [
  { ignores: ['.next/**'] },
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
];
