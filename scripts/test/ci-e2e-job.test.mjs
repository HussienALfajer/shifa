// ci.yml's `verify e2e` job (slice A-01-06): read-only, no secret, the pinned database images and
// Playwright's Chromium prepared before the part runs, the screens' pictures uploaded always and
// traces on failure only. The part, the needs and the aggregator are checked with the other parts in ci-verify-jobs.test.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { parse } from 'yaml';

const root = join(import.meta.dirname, '..', '..');
const ci = parse(readFileSync(join(root, '.github', 'workflows', 'ci.yml'), 'utf8'));
const job = ci.jobs.e2e;
const names = () => job.steps.map((s) => s.name ?? s.uses ?? s.run);
const uploadOf = (name) =>
  job.steps.find(
    (s) => s.name === name && /^actions\/upload-artifact@[0-9a-f]{40}/.test(s.uses ?? ''),
  );

describe('ci.yml verify e2e', () => {
  it('reads the repository only and uses no secret', () => {
    assert.deepEqual(job.permissions, { contents: 'read' });
    assert.ok(!/secrets\./.test(JSON.stringify(job)));
    const checkout = job.steps.find((s) => /^actions\/checkout@[0-9a-f]{40}/.test(s.uses ?? ''));
    assert.equal(checkout?.with?.['persist-credentials'], false);
  });

  it('prepares the database images and Chromium before the part runs', () => {
    const order = names();
    const part = order.indexOf('verify full --part e2e');
    assert.ok(part > order.indexOf('Pull database test images'));
    assert.ok(part > order.indexOf('Install Chromium'));
    const install = job.steps.find((s) => s.name === 'Install Chromium');
    assert.match(
      install.run,
      /pnpm --filter @shifa\/e2e exec playwright install --with-deps chromium/,
    );
  });

  // ADR-0066: a shard near its limit needs more shards. The limit is not raised to hide it.
  it('gives a shard 20 minutes', () => {
    assert.equal(job['timeout-minutes'], 20);
  });

  it('keeps traces for failed journeys only, for a week, under a name per shard', () => {
    assert.equal(job.env?.E2E_TRACE, '1');
    const upload = uploadOf('Upload traces');
    assert.equal(upload?.if, 'failure()');
    // The suffix is the nightly run's repeat; a pull request and a push have none (ADR-0068).
    assert.equal(
      upload.with.name,
      "e2e-traces-${{ matrix.shard }}${{ inputs.repeat && format('-{0}', inputs.repeat) || '' }}",
    );
    assert.equal(upload.with.path, 'e2e/test-results/');
    assert.equal(upload.with['retention-days'], 7);
  });

  // Outside the checkout: `look()` refuses a folder inside one.
  it('keeps the pictures of the screens of every run, for a week, under a name per shard', () => {
    const part = job.steps.find((s) => s.name === 'verify full --part e2e');
    assert.equal(part?.env?.E2E_SHOTS, '${{ runner.temp }}/screens');
    const upload = uploadOf('Upload screens');
    assert.equal(upload?.if, '${{ !cancelled() }}');
    assert.deepEqual(upload.with, {
      name: "e2e-screens-${{ matrix.shard }}${{ inputs.repeat && format('-{0}', inputs.repeat) || '' }}",
      path: '${{ runner.temp }}/screens/',
      'retention-days': 7,
      'if-no-files-found': 'ignore',
    });
    assert.equal(upload.uses, uploadOf('Upload traces').uses);
  });
});
