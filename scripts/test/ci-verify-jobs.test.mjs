// ci.yml's verify jobs (OD-34, OD-30): each part runs once in its own job and cannot be switched
// off quietly; the required `verify (full)` job reads every part's result (and, on pushes, the
// caches job's) and fails unless all passed; only the `caches` job saves caches, on pushes to
// main, and every job that runs repository code starts only after it succeeded; no job uses a
// Turborepo cache.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { parse } from 'yaml';
import { API_SHARDS, E2E_SHARDS, PARTS, WEB_SHELL_SHARDS } from '../lib/verify-steps.mjs';

const root = join(import.meta.dirname, '..', '..');
const ci = parse(readFileSync(join(root, '.github', 'workflows', 'ci.yml'), 'utf8'));
const SHARDED = { api: API_SHARDS, 'web-shell': WEB_SHELL_SHARDS, e2e: E2E_SHARDS };
const PART_JOBS = ['node', 'api', 'web-shell', 'build', 'dart', 'ui', 'e2e'];
const CODE_JOBS = ['checks', ...PART_JOBS, 'android'];
// Jobs that run only pinned tools (never repository or dependency code) or nothing at all.
const TOOL_JOBS = ['scope', 'caches', 'verify', 'audit', 'secrets', 'workflows'];
const CACHES_OK =
  "(needs.caches.result == 'success' || (github.event_name != 'push' && needs.caches.result == 'skipped'))";
const runs = (job) => (job.steps ?? []).map((s) => (typeof s.run === 'string' ? s.run : ''));
const oneLine = (s) => String(s ?? '').replace(/\s+/g, ' ');
const stepNamed = (job, name) => ci.jobs[job].steps.find((s) => s.name === name);

describe('ci.yml verify jobs', () => {
  it('runs verify docs once and each part once, in its own job', () => {
    const verifyRuns = Object.entries(ci.jobs).flatMap(([id, job]) =>
      runs(job)
        .filter((r) => r.includes('scripts/verify.mjs'))
        .map((r) => `${id}: ${r.trim()}`),
    );
    assert.deepEqual(verifyRuns.sort(), [
      'api: node scripts/verify.mjs full --part "$PART"',
      'build: node scripts/verify.mjs full --part build',
      'checks: node scripts/verify.mjs docs',
      'dart: node scripts/verify.mjs full --part dart',
      'e2e: node scripts/verify.mjs full --part "$PART"',
      'node: node scripts/verify.mjs full --part node',
      'ui: node scripts/verify.mjs full --part ui',
      'web-shell: node scripts/verify.mjs full --part "$PART"',
    ]);
  });

  // OD-195, ADR-0066: a sharded job runs every part of its name, one per matrix entry; with the
  // jobs above, every part of verify-steps runs in exactly one job.
  it('the sharded jobs run each of their parts once through their matrix', () => {
    const seen = ['build', 'dart', 'node', 'ui'];
    for (const [id, shards] of Object.entries(SHARDED)) {
      const job = ci.jobs[id];
      const shard = Array.from({ length: shards }, (_, i) => i + 1);
      assert.deepEqual(job.strategy, { 'fail-fast': false, matrix: { shard } }, id);
      const step = stepNamed(id, `verify full --part ${id}`);
      // The journeys' pictures (ci-e2e-job.test.mjs) are the one thing more that a part is told.
      const more = id === 'e2e' ? { E2E_SHOTS: '${{ runner.temp }}/screens' } : {};
      assert.deepEqual(step.env, { PART: `${id}-\${{ matrix.shard }}`, ...more }, id);
      assert.equal(job.name, `verify ${id} (\${{ matrix.shard }}/${shards})`);
      assert.deepEqual(job.permissions, { contents: 'read' }, id);
      seen.push(...shard.map((n) => `${id}-${n}`));
    }
    assert.deepEqual(seen.sort(), [...PARTS].sort());
    const matrices = Object.keys(ci.jobs).filter((id) => ci.jobs[id].strategy !== undefined);
    assert.deepEqual(matrices.sort(), Object.keys(SHARDED).sort());
  });

  // Slice 0.4-03: the ui job installs Playwright's Chromium for the browser tests and pulls the
  // screenshot image by its pinned digest before verify; a failure uploads the screenshot diffs.
  it('the ui job prepares Chromium and the pinned screenshot image, and keeps the diffs', () => {
    const ui = ci.jobs.ui;
    assert.equal(ui.permissions?.contents, 'read');
    const all = runs(ui).join('\n');
    assert.match(all, /pnpm --filter @shifa\/ui exec playwright install --with-deps chromium/);
    assert.match(
      all,
      /docker pull --quiet "\$\(node packages\/ui\/scripts\/screenshot-image\.ts\)"/,
    );
    const order = ui.steps.map((s) => s.name ?? s.uses ?? s.run);
    const verifyAt = order.indexOf('verify full --part ui');
    assert.ok(verifyAt > order.indexOf('Install Chromium'), 'Chromium before verify');
    assert.ok(verifyAt > order.indexOf('Pull the screenshot image'), 'image before verify');
    const upload = ui.steps.find((s) => /actions\/upload-artifact@[0-9a-f]{40}/.test(s.uses ?? ''));
    assert.ok(upload, 'uploads the screenshot diffs');
    assert.equal(upload.if, 'failure()');
    assert.equal(upload.with.path, 'packages/ui/screenshots/results/');
  });

  // Slice A-08-04: packages/print-templates needs its PDF service and Chromium before verify.
  it('the node job pulls the pinned PDF service and installs Chromium', () => {
    const order = ci.jobs.node.steps.map((s) => s.name ?? s.uses ?? s.run);
    const verifyAt = order.indexOf('verify full --part node');
    const pull = stepNamed('node', 'Pull the PDF service image').run.trim();
    assert.equal(pull, `docker pull --quiet "$(sed -n 's/^ *image: //p' infra/pdf/compose.yml)"`);
    for (const step of ['Pull the PDF service image', 'Install Chromium']) {
      assert.ok(order.indexOf(step) !== -1 && verifyAt > order.indexOf(step), step);
    }
  });

  it('runs code jobs only after scope and caches succeeded; parts only in full mode', () => {
    for (const id of CODE_JOBS) {
      const cond = oneLine(ci.jobs[id].if);
      assert.ok(cond.includes("!cancelled() && needs.scope.result == 'success'"), id);
      assert.ok(cond.includes(CACHES_OK), id);
      assert.equal(cond.includes("needs.scope.outputs.mode == 'full'"), id !== 'checks', id);
    }
    assert.ok(runs(ci.jobs.dart).some((r) => r.includes('git diff --exit-code -- pubspec.lock')));
  });

  it('every job outside the tool-only list waits for caches, unless it runs on pull requests only', () => {
    for (const [id, job] of Object.entries(ci.jobs)) {
      if (TOOL_JOBS.includes(id) || job.if === "github.event_name == 'pull_request'") continue;
      assert.ok([job.needs ?? []].flat().includes('caches'), `${id} does not wait for caches`);
    }
  });

  it('the tool-only jobs stay tool-only: no package install and no repository script', () => {
    assert.deepEqual(runs(ci.jobs.audit).filter(Boolean), ['pnpm audit --audit-level high']);
    for (const id of ['scope', 'caches', 'secrets', 'workflows']) {
      for (const r of runs(ci.jobs[id])) {
        assert.ok(
          !/\bpnpm\b|\bnpm\b|\bnode\b|\bnpx\b|scripts\/|\bdart\b|\bbash\b/.test(r),
          `${id}: ${r}`,
        );
      }
    }
    assert.equal(
      stepNamed('caches', 'Fetch pub packages').run,
      '"${SHIFA_FLUTTER_ROOT}/bin/flutter" pub get --enforce-lockfile',
    );
    assert.match(
      stepNamed('caches', 'Install Flutter').run,
      /^# System tools only[^\n]*\nexport PATH=\/usr\/sbin:\/usr\/bin:\/sbin:\/bin\n/,
    );
  });

  it('cannot switch a verify step off: no if, shell or continue-on-error on it or its job', () => {
    for (const id of [...CODE_JOBS, 'caches', 'verify']) {
      const job = ci.jobs[id];
      assert.equal(job['continue-on-error'], undefined, id);
      for (const step of job.steps ?? []) {
        assert.equal(step['continue-on-error'], undefined, `${id}: "${step.name}"`);
        const gate =
          (typeof step.run === 'string' &&
            /scripts\/(verify|check-ap[a-z-]+)\.mjs|flutter build|pubspec\.lock/.test(step.run)) ||
          id === 'verify';
        if (!gate) continue;
        for (const key of ['if', 'shell']) {
          assert.equal(step[key], undefined, `${id}: ${key} on "${step.name}"`);
        }
      }
    }
  });

  it('keeps the required check name on an aggregator wired to every result', () => {
    const verify = ci.jobs.verify;
    assert.equal(verify.name, 'verify (full)');
    assert.equal(verify.if, 'always()');
    assert.deepEqual([...verify.needs].sort(), [
      'android',
      'api',
      'build',
      'caches',
      'checks',
      'dart',
      'e2e',
      'node',
      'scope',
      'ui',
      'web-shell',
    ]);
    assert.deepEqual(verify.permissions, {});
    assert.equal(verify.steps.length, 1);
    assert.deepEqual(verify.steps[0].env, {
      EVENT: '${{ github.event_name }}',
      MODE: '${{ needs.scope.outputs.mode }}',
      SCOPE: '${{ needs.scope.result }}',
      CACHES: '${{ needs.caches.result }}',
      CHECKS: '${{ needs.checks.result }}',
      NODE: '${{ needs.node.result }}',
      API: '${{ needs.api.result }}',
      WEB_SHELL: '${{ needs.web-shell.result }}',
      BUILD: '${{ needs.build.result }}',
      DART: '${{ needs.dart.result }}',
      UI: '${{ needs.ui.result }}',
      E2E: '${{ needs.e2e.result }}',
      ANDROID_WANTED: '${{ needs.scope.outputs.android }}',
      ANDROID: '${{ needs.android.result }}',
    });
    const names = Object.values(ci.jobs).map((j) => j.name);
    assert.equal(names.filter((n) => n === 'verify (full)').length, 1);
  });

  it('uses no Turborepo cache, local or remote, in any job or the workflow env', () => {
    assert.ok(!/TURBO_(TOKEN|TEAM|API|REMOTE)/.test(JSON.stringify(ci.env ?? {})));
    for (const [id, job] of Object.entries(ci.jobs)) {
      assert.ok(!/TURBO_(TOKEN|TEAM|API|REMOTE)/.test(JSON.stringify(job)), `${id}: remote cache`);
      for (const step of job.steps ?? []) {
        assert.ok(!/turbo/i.test(String(step.with?.path ?? '')), `${id}: caches a turbo path`);
      }
    }
  });
});

describe('ci.yml caches (OD-30)', () => {
  // actions/cache (not /restore) saves at the end of the job, after repository code ran.
  const isSave = (s) => /actions\/cache(\/save)?@/.test(s.uses ?? '');

  it('runs on every push to main and only there, with exactly these steps in this order', () => {
    const caches = ci.jobs.caches;
    assert.equal(caches.if, "github.event_name == 'push'");
    assert.deepEqual(
      caches.steps.map((s) => s.name ?? s.uses.split('@')[0]),
      [
        'actions/checkout',
        'Look up pub cache',
        'Install Flutter',
        'Set up Flutter',
        'Fetch pub packages',
        'Save pub cache',
        'Look for the saved pub cache (1)',
        "Wait for another run's save (1)",
        'Look for the saved pub cache (2)',
        "Wait for another run's save (2)",
        'Check pub cache was saved',
      ],
    );
    // Only lookups, all of the key that is saved: nothing is extracted into this job.
    const { key } = stepNamed('caches', 'Save pub cache').with;
    for (const s of caches.steps.filter((x) => /actions\/cache\/restore@/.test(x.uses ?? ''))) {
      assert.equal(s.with['lookup-only'], true, s.name);
      assert.equal(s.with.key, key, s.name);
    }
    // The waits only wait, a minute in all, and only after a miss.
    for (const [n, seconds] of [
      [1, 20],
      [2, 40],
    ]) {
      const wait = stepNamed('caches', `Wait for another run's save (${n})`);
      assert.equal(wait.run, `sleep ${seconds}`);
      assert.ok(wait.if.includes(`steps.saved-${n}.outputs.cache-hit != 'true'`), wait.name);
      assert.equal(stepNamed('caches', `Look for the saved pub cache (${n})`).id, `saved-${n}`);
    }
    for (const s of caches.steps.filter(isSave)) assert.match(s.if, /github\.event_name == 'push'/);
  });

  it('a save is followed by a lookup that fails on a miss (a failed save only warns)', () => {
    for (const [save, check] of [['Save pub cache', 'Check pub cache was saved']]) {
      const s = stepNamed('caches', save);
      const c = stepNamed('caches', check);
      assert.match(c.uses, /^actions\/cache\/restore@/);
      assert.equal(c.with['lookup-only'], true);
      assert.equal(c.with['fail-on-cache-miss'], true);
      assert.equal(c.with.key, s.with.key);
      assert.equal(oneLine(c.if), oneLine(s.if));
    }
  });

  it('no other job saves; restores take exact keys only', () => {
    for (const [id, job] of Object.entries(ci.jobs)) {
      for (const step of job.steps ?? []) {
        if (id !== 'caches') assert.ok(!isSave(step), `${id} saves a cache`);
        if (/actions\/cache/.test(step.uses ?? '')) {
          assert.equal(step.with?.['restore-keys'], undefined, `${id}: restore-keys`);
        }
      }
    }
  });

  it('no workflow caches a Flutter SDK or uses a Flutter/Dart setup action (OD-35)', () => {
    const dir = join(root, '.github', 'workflows');
    for (const file of readdirSync(dir).filter((f) => /\.ya?ml$/.test(f))) {
      const workflow = parse(readFileSync(join(dir, file), 'utf8'));
      for (const [id, job] of Object.entries(workflow.jobs ?? {})) {
        for (const step of job.steps ?? []) {
          const where = `${file} ${id} "${step.name ?? step.uses}"`;
          assert.ok(!/flutter|setup-dart/i.test(step.uses ?? ''), `${where}: Flutter action`);
          if (/actions\/cache/.test(step.uses ?? '')) {
            assert.equal(file, 'ci.yml', `${where}: cache outside ci.yml`);
            assert.equal(step.with.path, '~/.pub-cache', `${where}: caches ${step.with.path}`);
            assert.match(step.with.key, /^ci-pub-/, where);
          } else if (!/actions\/setup-node@|pnpm\/action-setup@/.test(step.uses ?? '')) {
            assert.equal(step.with?.cache, undefined, `${where}: cache input`);
          }
        }
      }
    }
  });

  it('the android job installs Flutter as the dart job does and builds an app for nobody', () => {
    for (const step of ['Install Flutter', 'Set up Flutter', 'Fetch pub packages']) {
      assert.equal(stepNamed('android', step).run, stepNamed('dart', step).run, step);
    }
    assert.equal(ci.jobs.android.env.SHIFA_ANDROID_DEBUG_SIGNED, '1');
    assert.match(stepNamed('android', 'Build the APKs').run, /--split-per-abi/);
    // The one thing tried twice is the download from Maven (429), before the build and apart from it.
    const names = ci.jobs.android.steps.map((s) => s.name);
    assert.equal(names.indexOf('Build the APKs') - names.indexOf('Fetch the Android libraries'), 1);
    const fetch = stepNamed('android', 'Fetch the Android libraries').run;
    assert.deepEqual(fetch.match(/:app:\w+/g), [':app:checkReleaseAarMetadata']);
    const again = runs(ci.jobs.android).filter((r) => /\bsleep 60\b/.test(r));
    assert.deepEqual(again, [fetch]);
    assert.ok(!/secrets\./.test(JSON.stringify(ci.jobs.android)), 'no signing key in CI');
  });

  it('both jobs download and verify Flutter the same way before restoring anything', () => {
    const script = (job) => stepNamed(job, 'Install Flutter').run;
    assert.equal(script('dart'), script('caches'));
    const lines = script('dart').split('\n');
    const check = lines.indexOf(
      'echo "${FLUTTER_SHA256}  ${archive}" | sha256sum --check --strict',
    );
    const extract = lines.indexOf('tar -xJf "$archive" -C "$RUNNER_TEMP"');
    assert.ok(check > 0 && extract > check, 'checksum before extraction');
    assert.match(script('dart'), /curl -fsSL -o "\$archive" "https:\/\/storage\.googleapis\.com\//);
    assert.match(
      script('dart'),
      /jq -e 'keys - \["flutter","updateGitIgnore","updateVscodeSettings"\] == \[\]'/,
    );
    assert.match(script('dart'), /if \[ "\$pinned" != "\$FLUTTER_VERSION" \]; then/);
    const setUp = (job) => stepNamed(job, 'Set up Flutter').run;
    assert.equal(setUp('dart'), setUp('caches'));
    assert.match(setUp('dart'), /if \[ "\$installed" != "\$FLUTTER_VERSION" \]; then/);
    assert.ok(/^[0-9a-f]{64}$/.test(ci.env.FLUTTER_SHA256));
    assert.equal(ci.env.FLUTTER_TREE_SHA256, undefined);
    const steps = ci.jobs.dart.steps;
    const firstCache = steps.findIndex((s) => /actions\/cache/.test(s.uses ?? ''));
    assert.ok(steps.findIndex((s) => s.name === 'Install Flutter') < firstCache);
  });

  it('the caches job runs no repository code', () => {
    for (const r of runs(ci.jobs.caches)) {
      assert.ok(!/\bpnpm\b|\bnode\b|scripts\/|\bdart run\b/.test(r), r.split('\n')[0]);
    }
  });

  it('no job uses setup-node or pnpm caches', () => {
    for (const [id, job] of Object.entries(ci.jobs)) {
      for (const step of job.steps ?? []) {
        if (/actions\/setup-node@/.test(step.uses ?? '')) {
          assert.equal(step.with?.cache, undefined, `${id}: setup-node cache`);
        }
        if (/pnpm\/action-setup@/.test(step.uses ?? '')) {
          assert.ok([undefined, false, 'false'].includes(step.with?.cache), `${id}: pnpm cache`);
        }
      }
    }
  });
});

describe('verify (full) aggregator script', () => {
  const script = ci.jobs.verify.steps[0].run;
  const bash = spawnSync('bash', ['-c', 'exit 0']);
  const skip = bash.status === 0 || process.env.CI ? false : 'bash is not available';
  const decide = (env) =>
    spawnSync('bash', ['-c', script], {
      encoding: 'utf8',
      env: { PATH: process.env.PATH, ...env },
    }).status;
  const all = (result) => ({
    NODE: result,
    API: result,
    WEB_SHELL: result,
    BUILD: result,
    DART: result,
    UI: result,
    E2E: result,
    ANDROID: result,
    ANDROID_WANTED: 'true',
  });
  const pr = { EVENT: 'pull_request', SCOPE: 'success', CACHES: 'skipped', CHECKS: 'success' };
  const push = { ...pr, EVENT: 'push', CACHES: 'success' };

  it('passes when every part passed in full mode, on a pull request and on a push', {
    skip,
  }, () => {
    assert.equal(decide({ MODE: 'full', ...pr, ...all('success') }), 0);
    assert.equal(decide({ MODE: 'full', ...push, ...all('success') }), 0);
  });

  it('passes a docs-only pull request or push whose parts were skipped', { skip }, () => {
    assert.equal(decide({ MODE: 'docs', ...pr, ...all('skipped') }), 0);
    assert.equal(decide({ MODE: 'docs', ...push, ...all('skipped') }), 0);
  });

  it('fails on any failed, cancelled or wrongly skipped part', { skip }, () => {
    const jobs = Object.keys(all('')).filter((name) => name !== 'ANDROID_WANTED');
    assert.equal(jobs.length, PART_JOBS.length + 1);
    for (const job of jobs) {
      for (const bad of ['failure', 'cancelled', 'skipped', '']) {
        assert.equal(decide({ MODE: 'full', ...pr, ...all('success'), [job]: bad }), 1);
      }
      for (const bad of ['failure', 'cancelled', 'success']) {
        assert.equal(decide({ MODE: 'docs', ...push, ...all('skipped'), [job]: bad }), 1);
      }
    }
    assert.equal(decide({ MODE: 'docs', ...push, CHECKS: 'failure', ...all('skipped') }), 1);
    assert.equal(decide({ MODE: 'docs', ...push, CACHES: 'skipped', ...all('skipped') }), 1);
    assert.equal(decide({ MODE: 'full', ...pr, CHECKS: 'failure', ...all('success') }), 1);
    assert.equal(decide({ MODE: 'full', ...pr, SCOPE: 'failure', ...all('success') }), 1);
    assert.equal(decide({ MODE: '', ...pr, ...all('skipped') }), 1);
  });

  it("skips the app's build only when the change holds nothing of it", { skip }, () => {
    const with_ = (wanted, result) =>
      decide({
        MODE: 'full',
        ...pr,
        ...all('success'),
        ANDROID_WANTED: wanted,
        ANDROID: result,
      });
    assert.equal(with_('false', 'skipped'), 0);
    assert.equal(with_('false', 'success'), 1);
    assert.equal(with_('true', 'skipped'), 1);
    assert.equal(with_('', 'skipped'), 1);
  });

  it('fails a push whose caches job did not succeed, and a pull request that ran it', {
    skip,
  }, () => {
    for (const bad of ['failure', 'cancelled', 'skipped']) {
      assert.equal(decide({ MODE: 'full', ...push, CACHES: bad, ...all('success') }), 1, bad);
    }
    assert.equal(decide({ MODE: 'full', ...pr, CACHES: 'success', ...all('success') }), 1);
  });
});
