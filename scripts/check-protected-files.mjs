#!/usr/bin/env node
// Fails when the change against main modifies or deletes a merged migration, a file of
// docs/research/archive/, or an accepted ADR beyond its Status line (scripts/lib/protected-files.mjs).
import { join } from 'node:path';
import { checkProtectedFiles } from './lib/protected-files.mjs';

const { problems, checked, excepted } = checkProtectedFiles(join(import.meta.dirname, '..'));
// A file name cannot start a line of its own, so it cannot act as a CI workflow command.
const print = (line) => process.stdout.write(`${line.replace(/\p{Cc}/gu, '?')}\n`);
for (const problem of problems) print(problem);
for (const note of excepted) print(`exception: ${note}`);
// verify.mjs shows this line beside the step even when it passes.
if (excepted.length) {
  print(
    `verify-note: ${excepted.length} exception(s), waits for the owner: ${excepted.join('; ')}`,
  );
}
print(
  checked === null
    ? 'protected files: not compared (no main here); CI compares them'
    : `protected files: ${checked} changed file(s) of main checked, ${problems.length} refused, ${excepted.length} excepted`,
);
process.exitCode = problems.length ? 1 : 0;
