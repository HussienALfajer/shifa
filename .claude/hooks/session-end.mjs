#!/usr/bin/env node
// SessionEnd: warns when the session leaves uncommitted work behind.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { git, projectDir, readEvent } from './lib/io.mjs';

const event = await readEvent();
const root = projectDir(event);
try {
  const status = git(['status', '--porcelain'], root).trim();
  if (status) {
    const count = status.split('\n').length;
    process.stderr.write(
      `Warning: ${count} uncommitted change(s) left in the working tree. Commit them or note them in the slice file.\n`,
    );
  }
} catch {
  // not a git checkout; nothing to report
}
// /build-slice and /tweaks delete this marker at their last step; a session that ends before it
// leaves the Stop hook silent for every later session (ADR-0055, ADR-0056).
if (existsSync(join(root, '.claude', 'state', 'building'))) {
  process.stderr.write(
    'Warning: .claude/state/building is still there, so the Stop hook runs no verify. Delete it unless a slice is being built.\n',
  );
}
process.exit(0);
