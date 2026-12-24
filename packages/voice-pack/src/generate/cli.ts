// `pnpm voice:pack` (docs/process/voice-pack.md): run by hand on the owner's machine, with the
// speech engine's container up. Never in CI or production.
/* eslint-disable no-console -- a command line's words */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { readWrongClips, VoicePackVersion, voiceClip } from '@shifa/contracts';
import { readPack } from '../archive.ts';
import { ffmpeg } from './encoder.ts';
import { generatePack } from './generate.ts';
import { silma } from './provider.ts';

const USAGE = `pnpm voice:pack --version 2026.1 [--out file.tar]
  [--from earlier.tar [--wrong list.txt]] make only the clips marked wrong or missing, copy the rest
  [--spellings file.json]                 { "n.7": "the words with tashkeel" }
  [--container name]                      use the ffmpeg inside this container
  [--endpoint http://127.0.0.1:8088]`;

const { values } = parseArgs({
  // pnpm passes the separator of `pnpm voice:pack -- …` on.
  args: process.argv.slice(2).filter((arg) => arg !== '--'),
  options: {
    version: { type: 'string' },
    out: { type: 'string' },
    from: { type: 'string' },
    wrong: { type: 'string' },
    spellings: { type: 'string' },
    container: { type: 'string' },
    endpoint: { type: 'string' },
  },
});

// pnpm runs the script in the package: paths are the caller's.
const path = (file: string) => resolve(process.env['INIT_CWD'] ?? '.', file);

function spellingsOf(file: string): Record<string, string> {
  const read: unknown = JSON.parse(readFileSync(path(file), 'utf8'));
  const entries = Object.entries(read ?? {});
  const bad = entries.find(([key, text]) => !voiceClip(key) || typeof text !== 'string');
  if (bad) throw new Error(`not a clip's spelling: ${bad[0]}`);
  return Object.fromEntries(entries as [string, string][]);
}

const version = VoicePackVersion.safeParse(values.version);
if (!version.success || (values.wrong && !values.from)) {
  console.error(USAGE);
  process.exit(2);
}
const out = path(values.out ?? `voice-pack-${version.data}.tar`);
const { archive, bad } = await generatePack({
  version: version.data,
  provider: silma(values.endpoint),
  encode: ffmpeg(values.container),
  ...(values.from
    ? {
        earlier: {
          pack: readPack(readFileSync(path(values.from))),
          wrong: new Set(
            values.wrong ? readWrongClips(readFileSync(path(values.wrong), 'utf8')) : [],
          ),
        },
      }
    : {}),
  ...(values.spellings ? { spellings: spellingsOf(values.spellings) } : {}),
  onClip: (key, done, all) => {
    if (done % 25 === 0 || done === all) console.log(`${String(done)}/${String(all)} ${key}`);
  },
});
writeFileSync(out, archive);
console.log(`${out}: ${(archive.length / 1024 / 1024).toFixed(1)} MB`);
if (bad.length > 0) {
  console.error(`${String(bad.length)} clips are not in it, no take of them passed:`);
  for (const { key, problem } of bad) console.error(`  ${key}: ${problem}`);
  console.error(`Make them alone: --from ${out} --spellings words.json, under the same version.`);
  process.exitCode = 1;
}
// Refused here rather than after an upload (too large for a screen).
readPack(archive);
