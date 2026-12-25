import { createConfig } from '@shifa/eslint-config';

export default [
  { ignores: ['test-results/**', 'playwright-report/**'] },
  // support/page.ts moves a session's last activity in the throwaway harness database, as a test
  // does with @shifa/db/testing: the journeys' only raw database access; support/clock.ts moves a reminder and a pause the same way.
  // scripts/rehearsal: the failure rehearsal locks, cuts and counts in its own throwaway database.
  ...createConfig({
    tsconfigRootDir: import.meta.dirname,
    allowRawDb: ['support/page.ts', 'support/clock.ts', 'scripts/rehearsal/*.ts'],
  }),
];
