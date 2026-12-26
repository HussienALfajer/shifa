// Where pictures of the running app may be written (e2e/support/look.ts and prints.ts, for
// `pnpm app:shot` and `E2E_SHOTS`): never inside a git checkout, because this repository is public
// (security review L2). Any checkout counts, not only this one: `git add` in another worktree
// publishes a picture just as well.
import { existsSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/** The folder's full path; throws when it, or a folder above it, holds a `.git`. */
export function pictureFolder(folder) {
  const dir = resolve(folder);
  // The first folder that exists says where a link really leads, and on Windows the true case.
  let at = dir;
  while (!existsSync(at) && dirname(at) !== at) at = dirname(at);
  at = existsSync(at) ? realpathSync.native(at) : at;
  for (;;) {
    // A folder in the main checkout, a file in a worktree.
    if (existsSync(join(at, '.git'))) {
      throw new Error(`pictures go to a folder outside the repository; ${dir} is inside ${at}`);
    }
    if (dirname(at) === at) return dir;
    at = dirname(at);
  }
}
