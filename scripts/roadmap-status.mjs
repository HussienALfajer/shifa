#!/usr/bin/env node
// Prints the status of the slices from the Status line of docs/slices/*.md, the only place it is
// kept (docs/slices/README.md). Read-only: the table is never committed.
//   node scripts/roadmap-status.mjs            every slice
//   node scripts/roadmap-status.mjs A-11b      the slices of one spec (or one slice)
//   node scripts/roadmap-status.mjs --open     what is not done
// Exits 1 when a file has no Status line or an unknown state.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SLICE_FILE = /^(?!README|_).+\.md$/;
/** `Folded`: planned, then built inside another slice; its ID is not used again. */
const STATE = /^(Planned|In progress|In review|Done|Folded)\b/;
const TITLE_LENGTH = 72;

/**
 * @param {string} name file name in docs/slices
 * @param {string} text its content
 * @returns {{ id: string, title: string, state: string, prs: string, tier: string, ok: boolean }}
 */
export function readSlice(name, text) {
  // The ID ends where the kebab title starts: `A-05-07-tickets…`, `0.3-s2a-pgbouncer…`.
  const id = name.match(/^(?:\d+\.\d+-s?\d+\w*|[A-Z]-\d+\w?-\d+\w?)(?=-|\.md$)/)?.[0] ?? name;
  const heading = text.match(/^# (.+)$/m)?.[1]?.trim() ?? '';
  const title = heading.toLowerCase().startsWith(id.toLowerCase())
    ? heading.slice(id.length).replace(/^[\s:.–—-]+/, '')
    : heading;
  const line = text.match(/^Status:[ \t]*(.*)$/m)?.[1]?.trim() ?? '';
  const state = line.match(STATE)?.[1];
  const [own = ''] = line.split(' · ');
  return {
    id,
    title,
    state: state ?? (line ? `? ${own.slice(0, 40)}` : '? no Status line'),
    prs: state === 'Done' ? [...new Set(own.match(/#\d+/g) ?? [])].join(' ') : '',
    tier: line.match(/ · Tier: (T[0-2])\b/)?.[1] ?? '',
    ok: state !== undefined,
  };
}

/** @param {string} dir docs/slices */
export function readSlices(dir) {
  return readdirSync(dir)
    .filter((name) => SLICE_FILE.test(name))
    .map((name) => readSlice(name, readFileSync(join(dir, name), 'utf8')))
    .sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
}

/**
 * @param {ReturnType<typeof readSlices>} slices
 * @param {{ only?: string | undefined, open?: boolean }} [options] `only`: a spec or slice ID
 */
export function selectSlices(slices, { only, open = false } = {}) {
  const id = only?.toLowerCase();
  return slices.filter((s) => {
    const own = s.id.toLowerCase();
    const named = id === undefined || own === id || own.startsWith(`${id}-`);
    return named && !(open && (s.state === 'Done' || s.state === 'Folded'));
  });
}

/** @param {ReturnType<typeof readSlices>} slices */
export function formatTable(slices) {
  const cut = (t) => (t.length > TITLE_LENGTH ? `${t.slice(0, TITLE_LENGTH - 1)}…` : t);
  const rows = slices.map(
    (s) => `| ${s.id} | ${cut(s.title)} | ${s.tier} | ${s.state} | ${s.prs} |`,
  );
  const counts = new Map();
  for (const s of slices) {
    const key = s.ok ? s.state : 'unknown';
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const summary = [...counts].map(([state, n]) => `${state} ${n}`).join(', ');
  return [
    '| Slice | Title | Tier | State | PR |',
    '|---|---|---|---|---|',
    ...rows,
    '',
    `${slices.length} slices${summary && `: ${summary}`}`,
    '',
  ].join('\n');
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const all = readSlices(join(import.meta.dirname, '..', 'docs', 'slices'));
  const slices = selectSlices(all, {
    only: args.find((a) => !a.startsWith('-')),
    open: args.includes('--open'),
  });
  process.stdout.write(formatTable(slices));
  if (slices.some((s) => !s.ok)) process.exitCode = 1;
}
