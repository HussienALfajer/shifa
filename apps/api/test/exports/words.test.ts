// The archive's own words and pieces (spec A-12 criteria 32, 34; slice A-12-04): every exported table,
// column and code of the database has its Arabic words in the dictionary, so a new one fails here
// until it has them; and the parts nothing else sees: ranges, CSV fields, large entries, percents.
import { randomBytes } from 'node:crypto';
import { exportPlan } from '@shifa/db';
import { superuserDb, testDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { asText, csvFile } from '../../src/modules/exports/csv.ts';
import { percentOf } from '../../src/modules/exports/export-job.ts';
import { rangeOf } from '../../src/modules/exports/ranges.ts';
import { CODE_WORDS } from '../../src/modules/exports/words-codes.ts';
import { COLUMN_WORDS, columnWords, OF_TABLE } from '../../src/modules/exports/words-columns.ts';
import { SOFT } from '../../src/modules/exports/words-soft-links.ts';
import { TABLE_WORDS } from '../../src/modules/exports/words-tables.ts';
import { ZipWriter } from '../../src/modules/exports/zip.ts';
import { csvOf, openZip } from './zip-reader.ts';

const { tables } = exportPlan();
const columns = tables.flatMap((t) => t.columns.map((c) => `${t.name}.${c.name}`));
/** The codes each exported column may hold, by the database's own checks. */
const codes = new Map<string, Set<string>>();

beforeAll(async () => {
  // Runs the migrations of this worker's database.
  await testDb().ping();
  const { rows } = await superuserDb(workerDatabaseName()).execute<{ t: string; def: string }>(sql`
    select c.conrelid::regclass::text as t, pg_get_constraintdef(c.oid) as def
      from pg_constraint c join pg_class r on r.oid = c.conrelid
     where c.contype = 'c' and r.relnamespace = 'public'::regnamespace`);
  for (const { t, def } of rows) {
    for (const [, column = '', list = ''] of def.matchAll(/\((\w+) = ANY \(ARRAY\[([^\]]*)\]\)/g)) {
      const name = `${t}.${column}`;
      if (!columns.includes(name)) continue;
      const found = codes.get(name) ?? new Set();
      for (const [, code = ''] of list.matchAll(/'([^']*)'::text/g)) found.add(code);
      codes.set(name, found);
    }
  }
});

describe('the dictionary', () => {
  it('has words for every table and column, and for none that is gone', () => {
    const names = tables.map((t) => t.name);
    expect(names.filter((n) => !TABLE_WORDS[n])).toEqual([]);
    expect(Object.keys(TABLE_WORDS).filter((n) => !names.includes(n))).toEqual([]);
    const wordless = tables.flatMap((t) =>
      t.columns.filter((c) => !columnWords(t.name, c.name)).map((c) => `${t.name}.${c.name}`),
    );
    expect(wordless).toEqual([]);
    const known = new Set(tables.flatMap((t) => t.columns.map((c) => c.name)));
    expect(Object.keys(COLUMN_WORDS).filter((n) => !known.has(n))).toEqual([]);
    expect(Object.keys(OF_TABLE).filter((n) => !columns.includes(n))).toEqual([]);
    const links = Object.entries(SOFT).flat();
    expect(links.filter((n) => !columns.includes(n))).toEqual([]);
  });

  it('has words for every code the database allows', () => {
    expect(codes.size).toBeGreaterThan(40);
    const wordless = [...codes].flatMap(([column, allowed]) =>
      [...allowed].filter((code) => !CODE_WORDS[column]?.[code]).map((code) => `${column}/${code}`),
    );
    expect(wordless).toEqual([]);
  });
});

describe('a range', () => {
  const none = { ifRange: undefined };
  it.each([
    ['bytes=0-', { from: 0, to: 99 }],
    ['bytes=10-19', { from: 10, to: 19 }],
    ['bytes=90-500', { from: 90, to: 99 }],
    ['bytes=-5', { from: 95, to: 99 }],
    ['bytes=-500', { from: 0, to: 99 }],
    ['bytes=100-', null],
    ['bytes=20-10', null],
    ['bytes=-', null],
    ['bytes=-0', null],
    ['bytes=0-1,5-6', null],
    ['lines=0-1', null],
    [undefined, null],
  ])('%s of 100 bytes', (asked, range) => {
    expect(rangeOf({ asked, ...none }, 100, '"a"')).toEqual(range);
  });

  it('of other bytes is none', () => {
    const asked = 'bytes=1-2';
    expect(rangeOf({ asked, ifRange: '"a"' }, 100, '"a"')).toEqual({ from: 1, to: 2 });
    expect(rangeOf({ asked, ifRange: '"b"' }, 100, '"a"')).toBeNull();
  });
});

it('a CSV field keeps an empty text apart from no value', () => {
  const lines = [
    ['a', null],
    ['', ' space '],
    ['"q", c', 'two\r\nlines'],
    ['=1+1', '٣'],
  ];
  const read = csvOf(csvFile(['x', 'y'], lines));
  expect(csvFile(['x', 'y'], lines).toString('utf8')).toContain('\r\n"","');
  expect(read.map((r) => [r['x'], r['y']])).toEqual(lines);
});

it('a file named as a formula is none in the list of files', () => {
  expect(['=1+1.png', '+a', '-b', '@c', 'صورة=1.png', null].map(asText)).toEqual([
    "'=1+1.png",
    "'+a",
    "'-b",
    "'@c",
    'صورة=1.png',
    null,
  ]);
});

it('entries of any size and kind open as they were written', async () => {
  const written: Buffer[] = [];
  const zip = new ZipWriter(
    (bytes) => {
      written.push(bytes);
      return Promise.resolve();
    },
    'a password of words',
    new Date('2026-12-24T10:00:00Z'),
  );
  const large = randomBytes(3_000_017);
  const chunks = [large.subarray(0, 5), large.subarray(5, 1_000_000), large.subarray(1_000_000)];
  await zip.add('large.bin', chunks, { packed: true });
  await zip.add('empty.txt', []);
  await zip.add('ملف.csv', [Buffer.from('نص '.repeat(50_000))]);
  await zip.close();
  const whole = Buffer.concat(written);
  // The older end record counts them too, or p7zip 16 calls the archive damaged.
  expect(whole.readUInt16LE(whole.length - 12)).toBe(3);
  const opened = openZip(whole, 'a password of words');
  expect(opened.get('large.bin')?.content.equals(large)).toBe(true);
  expect(opened.get('empty.txt')?.content.length).toBe(0);
  expect(opened.get('ملف.csv')?.content.toString('utf8')).toBe('نص '.repeat(50_000));
});

it('the bar only goes forward, whatever is in it', () => {
  for (const withFiles of [true, false]) {
    const bar = (['tables', 'books', 'files', 'seal'] as const).flatMap((step) =>
      [0, 1, 2].map((done) => percentOf(withFiles, { step, done, total: 2 })),
    );
    expect(bar).toEqual([...bar].sort((a, b) => a - b));
    expect(bar.at(-1)).toBeLessThan(100);
  }
});
