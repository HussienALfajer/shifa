// How long a test and a hook may take, in every Vitest project of the repository. Vitest's own
// limits (5 s and 10 s) are for one suite alone; CI runs every package's tests at once on a few
// cores, where slow is not wrong: the same tests failed there one after another. A limit here only
// ends a test that hangs; it is never a check of speed.
//
// Spread first in the `test` of each project (a project does not take them from the config around
// it); a suite that needs longer raises them after the spread.
// `scripts/test/vitest-limits.test.mjs` fails on a project below them.
export const TEST_LIMITS = { testTimeout: 30_000, hookTimeout: 60_000 } as const;
