#!/usr/bin/env node
// Enforces the byte budgets of the files sessions read as instructions
// (docs/process/development-workflow.md §8). Exits 1 when any file is over budget.

import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { budgetFor } from './lib/instruction-budgets.mjs';

const root = join(import.meta.dirname, '..');
const SKIP = new Set(['node_modules', '.git', '.turbo', 'dist', 'coverage', '.verify']);

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = join(dir, entry.name);
    // Claude Code's git worktrees are other branches' checkouts, each checked in its own run.
    if (relative(root, full) === join('.claude', 'worktrees')) continue;
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

let over = 0;
let checked = 0;
for (const file of walk(root)) {
  const rel = relative(root, file).replaceAll(sep, '/');
  const budget = budgetFor(rel);
  if (budget === undefined) continue;
  checked += 1;
  const size = statSync(file).size;
  if (size > budget) {
    over += 1;
    process.stdout.write(`over budget: ${rel} is ${size} bytes (limit ${budget})\n`);
  }
}
process.stdout.write(`instruction files checked: ${checked}, over budget: ${over}\n`);
process.exitCode = over ? 1 : 0;
