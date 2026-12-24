#!/usr/bin/env node
// Fails when an APK of the patient app is missing or over its budget (lib/apk-size.mjs). Run after
// `flutter build apk --release --split-per-abi`; CI adds the table to the job summary.
import { appendFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { APK_ABIS, apkName, apkReport } from './lib/apk-size.mjs';

const dir = join(
  import.meta.dirname,
  '..',
  'apps',
  'patient-app',
  'build',
  'app',
  'outputs',
  'flutter-apk',
);
const sizes = Object.fromEntries(
  APK_ABIS.map((abi) => join(dir, apkName(abi)))
    .map((path, i) => [APK_ABIS[i], path])
    .filter(([, path]) => existsSync(path))
    .map(([abi, path]) => [abi, statSync(path).size]),
);
const { lines, problems } = apkReport(sizes);
const table = `${lines.join('\n')}\n`;
process.stdout.write(table);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Patient app size\n\n${table}\n`);
}
for (const problem of problems) process.stdout.write(`apk-size: ${problem}\n`);
process.exitCode = problems.length ? 1 : 0;
