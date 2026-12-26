// The documents that code reads (scripts/lib/doc-inputs.mjs) are the ones CI treats as code: a new
// import or test that reads another file of docs/ fails here until the list, and ci.yml with it,
// names that file. A path put together at run time is not seen.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { DOC_INPUTS, docReferences, isDocInput } from '../lib/doc-inputs.mjs';

const root = join(import.meta.dirname, '..', '..');
const SOURCE = /\.([cm]?[jt]sx?|json|css|html|dart|ya?ml|sh)$|(^|\/)[^/]*Dockerfile[^/]*$/;
// scripts/ and .claude/ are tested by `verify docs`, which docs-only changes run; spikes/ have no
// tests in verify; docs/ is not code.
const LEFT_OUT = /^(docs|scripts|spikes|\.claude|\.github)\//;

describe('documents that code reads', () => {
  it('are all on the list, and nothing else is', () => {
    // Tracked and new files that hold the word: reading every file takes minutes on Windows.
    const grep = ['grep', '-lwzI', '--untracked', '-e', 'docs'];
    const files = execFileSync('git', grep, { cwd: root, encoding: 'utf8' })
      .split('\0')
      .filter((f) => SOURCE.test(f) && !LEFT_OUT.test(f));
    const read = files.flatMap((file) =>
      docReferences(readFileSync(join(root, file), 'utf8'))
        // `'docs', 'grafana'` in a list of words is not a path of this repository.
        .filter((path) => existsSync(join(root, path)))
        .map((path) => ({ file, path })),
    );
    const listed = (path) => isDocInput(path) || isDocInput(`${path}/`);
    assert.deepEqual(
      read.filter(({ path }) => !listed(path)),
      [],
      'add the document to DOC_INPUTS (scripts/lib/doc-inputs.mjs) and to the scope job of ci.yml',
    );
    for (const input of DOC_INPUTS) {
      assert.ok(existsSync(join(root, input)), `${input} does not exist`);
      const used = read.some(({ path }) => `${path}/`.startsWith(input) || path === input);
      assert.ok(used, `no code reads ${input}`);
    }
  });

  it('are found in imports, path calls and URLs, not in comments or prose', () => {
    for (const [source, paths] of [
      ["import a from '../../../docs/brand/logo/a.svg';", ['docs/brand/logo/a.svg']],
      ["read(\n  join(root, 'docs', 'specs', 'x.md'),\n)", ['docs/specs/x.md']],
      ["readFileSync('docs/roadmap.md')", ['docs/roadmap.md']],
      ['readFileSync(`${root}/docs/roadmap.md`)', ['docs/roadmap.md']],
      ["readdirSync(join(root, 'docs'))", ['docs/']],
      ['background: url(../docs/brand/a.svg);', ['docs/brand/a.svg']],
      ["// see '../docs/adr/0001.md'\n * '../docs/x.md'", []],
      ["throw new Error('no host (see docs/process/site.md)')", []],
      ["entry.type === 'docs'", []],
    ]) {
      assert.deepEqual(docReferences(source), paths, source);
    }
  });
});
