// The patient app's words in Dart (registered as `app-l10n` in scripts/drift.config.mjs):
// Flutter's gen-l10n turns packages/i18n/generated/arb into apps/patient-app/lib/src/l10n/generated.
// Runs after `i18n`, in a small project under the check's temp directory, so the committed app is
// never touched. The settings are app_words.yaml, not l10n.yaml: Flutter's own build would find that
// name and write the words again inside every build.
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const TIMEOUT_MS = 180_000;
const ARB = 'packages/i18n/generated/arb';

function run(args, cwd) {
  return new Promise((done) => {
    const child = spawn(process.execPath, args, {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: TIMEOUT_MS,
      env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
    });
    let output = '';
    child.stdout.on('data', (d) => {
      output += d;
    });
    child.stderr.on('data', (d) => {
      output += d;
    });
    child.on('close', (code) => done({ code: code ?? 1, output }));
    child.on('error', (err) => done({ code: 1, output: String(err) }));
  });
}

/** @param {{ appDir?: string }} [options] repo-relative directory of the app */
export function appL10nCheck({ appDir = 'apps/patient-app' } = {}) {
  const output = `${appDir}/lib/src/l10n/generated`;
  return {
    name: 'app-l10n',
    inputs: [ARB, `${appDir}/app_words.yaml`],
    outputs: [output],
    hint: "the patient app's words changed: run `node scripts/check-drift.mjs --fix` and commit them",
    async generate(outDir, { root }) {
      const work = join(outDir, '.work', 'app_l10n');
      mkdirSync(join(work, 'arb'), { recursive: true });
      cpSync(join(root, ARB), join(work, 'arb'), { recursive: true });
      const config = readFileSync(join(root, appDir, 'app_words.yaml'), 'utf8')
        .replace(/^arb-dir: .*$/m, 'arb-dir: arb')
        .replace(/^output-dir: .*$/m, 'output-dir: out');
      writeFileSync(join(work, 'l10n.yaml'), config);
      writeFileSync(
        join(work, 'pubspec.yaml'),
        'name: app_l10n\nenvironment:\n  sdk: ^3.13.0\nflutter:\n  generate: true\n',
      );
      const dart = join(root, 'scripts', 'dart.mjs');
      for (const args of [
        [dart, 'flutter', 'gen-l10n'],
        [dart, 'dart', 'format', 'out'],
      ]) {
        const result = await run(args, work);
        if (result.code !== 0) throw new Error(`${args[2]} failed\n${result.output}`);
      }
      cpSync(join(work, 'out'), join(outDir, output), { recursive: true });
    },
  };
}
