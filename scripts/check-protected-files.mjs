#!/usr/bin/env node
// Fails when the change against main modifies or deletes a merged migration, a file of
// docs/research/archive/, or an accepted ADR beyond its Status line (scripts/lib/protected-files.mjs).
import { join } from 'node:path';
import { checkProtectedFiles } from './lib/protected-files.mjs';

const { problems, checked } = checkProtectedFiles(join(import.meta.dirname, '..'));
for (const problem of problems) {
  // A file name cannot start a line of its own, so it cannot act as a CI workflow command.
  process.stdout.write(`${problem.replace(/\p{Cc}/gu, '?')}\n`);
}
process.stdout.write(
  checked === null
    ? 'protected files: not compared (no main here); CI compares them\n'
    : `protected files: ${checked} changed file(s) of main checked, ${problems.length} refused\n`,
);
process.exitCode = problems.length ? 1 : 0;
