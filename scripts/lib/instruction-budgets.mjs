// The byte budgets of scripts/check-instruction-size.mjs (docs/process/development-workflow.md §8).
const KB = 1024;

/** Files with a budget of their own: the root instructions and the documents most sessions read. */
const NAMED = {
  'CLAUDE.md': 4 * KB,
  'REVIEW.md': 5 * KB,
  'docs/open-decisions.md': 30 * KB,
  'docs/process/development-workflow.md': 10 * KB,
  'docs/product/design-principles.md': 4 * KB,
};

/**
 * @param {string} path repository path with forward slashes
 * @returns {number | undefined} budget in bytes, or undefined if the file has none
 */
export function budgetFor(path) {
  if (Object.hasOwn(NAMED, path)) return NAMED[path];
  // The rest of docs/ is documentation, not instructions; nested docs/ folders are still checked.
  if (path.startsWith('docs/')) return undefined;
  const name = path.split('/').at(-1);
  // Every other CLAUDE.md (packages, tooling, .claude/CLAUDE.md) gets the per-package budget.
  if (name === 'CLAUDE.md' || name === 'CLAUDE.local.md') return 4 * KB;
  if (/^\.claude\/rules\/.*\.md$/.test(path)) return 3 * KB;
  if (/^\.claude\/skills\/.*\/SKILL\.md$/.test(path)) return 4 * KB;
  return undefined;
}
