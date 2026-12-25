// The documents that code reads: the logos the web apps and the design system import, and two files
// packages/ui tests parse. A change to one of them is a code change, so it never counts as docs-only
// in CI (ADR-0066). The `scope` job of ci.yml runs no repository code and so repeats this list as a
// pattern (scripts/test/ci-scope.test.mjs compares them); scripts/test/doc-inputs.test.mjs fails
// when code starts to read a document that is not listed.

/** Paths from the root; one that ends in `/` is a whole folder. */
export const DOC_INPUTS = Object.freeze([
  'docs/brand/',
  'docs/slices/0.4-04-rtl-gate-components.md',
  'docs/specs/design-system/0.4-design-system-foundations.md',
]);

/** @param {string} path from the root, with forward slashes */
export const isDocInput = (path) =>
  DOC_INPUTS.some((input) => (input.endsWith('/') ? path.startsWith(input) : path === input));

/**
 * The paths under docs/ that a source text names as a file to read: a string or URL that holds
 * `docs/…` right after a quote or a slash, or the segments of a path call (`'docs', 'brand'`).
 * Lines that are comments are left out; so is prose that only mentions a document.
 * @param {string} source
 * @returns {string[]}
 */
export function docReferences(source) {
  const code = source
    .split('\n')
    .filter((line) => !/^\s*(\/\/|\/?\*|#|<!--)/.test(line))
    .join('\n');
  const found = [...code.matchAll(/['"`/]docs\/([^\s'"`)*?#]*)/g)].map((m) => `docs/${m[1]}`);
  for (const [, rest] of code.matchAll(/['"`]docs['"`]((?:\s*,\s*['"`][^'"`\n]+['"`])+)/g)) {
    found.push(['docs', ...[...rest.matchAll(/['"`]([^'"`]+)['"`]/g)].map((m) => m[1])].join('/'));
  }
  // The folder itself, handed to something that lists it.
  if (/\b(?:join|resolve)\([^;]{0,200}?['"`]docs['"`],?\s*\)/.test(code)) found.push('docs/');
  return found;
}
