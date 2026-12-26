import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { formatTable, readSlice, readSlices, selectSlices } from '../roadmap-status.mjs';

const slice = (title, status) => `# ${title}\n\n${status}\nSpec: x\n\n## Goal\n`;

describe('readSlice', () => {
  it('reads the id, title, state, pull requests and tier', () => {
    const text = slice(
      'A-01-07 Sign-in screens',
      'Status: Done (#144, #145, 2026-11-24; part 2 in #145) · Tier: T1 · Branch: `feat/x`',
    );
    assert.deepEqual(readSlice('A-01-07-ui-sign-in-screens.md', text), {
      id: 'A-01-07',
      title: 'Sign-in screens',
      state: 'Done',
      prs: '#144 #145',
      tier: 'T1',
      ok: true,
    });
  });

  it('knows every form of slice id', () => {
    const id = (name) => readSlice(name, '').id;
    assert.equal(id('0.2-09b1-api-telemetry.md'), '0.2-09b1');
    assert.equal(id('0.3-s2a-pgbouncer-harness.md'), '0.3-s2a');
    assert.equal(id('A-06-04a-price-list.md'), 'A-06-04a');
    assert.equal(id('A-11b-05-ui-account.md'), 'A-11b-05');
  });

  it('takes no pull request from a slice that is not done', () => {
    const text = slice('B-01-02 x', 'Status: In review (#400) · Tier: T0 · Branch: `b`');
    const { state, prs, ok } = readSlice('B-01-02-x.md', text);
    assert.deepEqual({ state, prs, ok }, { state: 'In review', prs: '', ok: true });
  });

  it('marks a missing Status line and an unknown state', () => {
    assert.equal(readSlice('B-01-01-x.md', '# B-01-01 x\n').state, '? no Status line');
    const built = readSlice('B-01-01-x.md', slice('B-01-01 x', 'Status: Built · Tier: T0'));
    assert.deepEqual([built.state, built.ok], ['? Built', false]);
  });
});

describe('the table', () => {
  const dir = mkdtempSync(join(tmpdir(), 'shifa-slices-'));
  const files = {
    'README.md': '# Slices\n\nStatus: Living\n',
    '_template.md': slice('x', 'Status: Planned | Done · Tier: T0'),
    'A-02-10-last.md': slice('A-02-10 Last', 'Status: Planned · Tier: T1'),
    'A-02-01-first.md': slice('A-02-01 First', 'Status: Done (#1, 2026-11-26) · Tier: T1'),
    'A-11a-01-other.md': slice('A-11a-01 Other', 'Status: In progress · Tier: T0'),
    'A-11b-01-more.md': slice('A-11b-01 More', 'Status: Folded into A-11a-01.'),
  };
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  const ids = (list) => list.map((s) => s.id);

  it('lists the slices in order, without the README and the template', () => {
    assert.deepEqual(ids(readSlices(dir)), ['A-02-01', 'A-02-10', 'A-11a-01', 'A-11b-01']);
  });

  it('selects one spec, one slice or what is open', () => {
    const all = readSlices(dir);
    assert.deepEqual(ids(selectSlices(all, { only: 'a-02' })), ['A-02-01', 'A-02-10']);
    assert.deepEqual(ids(selectSlices(all, { only: 'A-11a-01' })), ['A-11a-01']);
    assert.deepEqual(ids(selectSlices(all, { only: 'A-1' })), []);
    assert.deepEqual(ids(selectSlices(all, { open: true })), ['A-02-10', 'A-11a-01']);
  });

  it('prints rows and counts', () => {
    const out = formatTable(readSlices(dir));
    assert.match(out, /^\| A-02-01 \| First \| T1 \| Done \| #1 \|$/m);
    assert.match(out, /4 slices: Done 1, Planned 1, In progress 1, Folded 1/);
  });
});

it('every slice file of the repository has a known state', () => {
  const slices = readSlices(join(import.meta.dirname, '..', '..', 'docs', 'slices'));
  assert.ok(slices.length > 0);
  assert.deepEqual(
    slices.filter((s) => !s.ok).map((s) => `${s.id}: ${s.state}`),
    [],
  );
});
