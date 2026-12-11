import { createConfig } from '@shifa/eslint-config';

export default createConfig({ tsconfigRootDir: import.meta.dirname, money: ['src/**'] });
