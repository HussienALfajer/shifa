// Slice B-01-05's contract check: what the fake mouth answers and what the screens send parse with
// the contract, and every reason, detail and item the server can name has its words.
import { DentalFavourites, Mouth, WriteTeethRequest, WriteTeethResult } from '@shifa/contracts';
import { DETAILS, EXTRACTION_REASONS, IMPOSSIBLE, ITEMS, type Item } from '@shifa/dental-chart';
import dental from '@shifa/i18n/locales/ar/dental.json' with { type: 'json' };
import { expect, it } from 'vitest';
import { type Draft, queued, wireOf } from '../src/clinical/teeth/command.ts';
import { VISIT_ID } from './a07-visit-support.ts';
import { HELPER, nextId, recorded } from './b01-teeth-support.ts';

const texts: Readonly<Record<string, string>> = dental;

it('the mouth, a write and its answer parse', () => {
  const server = recorded();
  expect(Mouth.safeParse(server.read()).error).toBeUndefined();
  server.writing = null;
  expect(Mouth.safeParse(server.read()).error).toBeUndefined();
  server.writing = 'dentist';
  server.add('fracture', 47, {}, { visitId: VISIT_ID, by: HELPER });
  const recordId = nextId();
  const body = {
    commands: [47, 26].map((tooth) => ({
      commandId: nextId(),
      deviceTime: '2026-12-03T07:40:00.000Z',
      kind: 'note' as const,
      recordId: tooth === 26 ? recordId : nextId(),
      tooth,
      text: 'يراقب',
      baseVersions: [{ tooth, version: 0 }],
      after: [],
      ends: [],
    })),
  };
  expect(WriteTeethRequest.safeParse(body).error).toBeUndefined();
  const result = server.write(body);
  expect(WriteTeethResult.safeParse(result).error).toBeUndefined();
  expect(result.applied).toHaveLength(1);
  expect(result.refused[0]?.code).toBe('stale_tooth');
  expect(DentalFavourites.safeParse({ adult: ['caries'], child: [] }).error).toBeUndefined();
});

const add = (item: Item, tooth: number, said = {}): Draft => ({
  kind: 'add',
  item,
  said,
  parts: [{ recordId: nextId(), tooth, beside: false, area: null, role: null }],
  groupId: null,
  ends: [],
});
const other = (kind: string, said: object) =>
  ({ kind, recordId: nextId(), ends: [], ...said }) as unknown as Draft;

it.each<[string, Draft]>([
  ['a record', add('filling', 26, { surfaces: ['O'], detail: 'composite' })],
  ['a plan with its reason', add('extracted', 36, { status: 'planned', reason: 'impaction' })],
  ['a change', other('change', { said: { status: 'elsewhere', doneOn: '2026-12-01' } })],
  ['«تم اليوم»', other('mark_done', { doneOn: '1900-01-01' })],
  ['what was recorded wrong', other('mark_wrong', { reason: 'السن المقصود 47' })],
  ['a removal', other('remove', {})],
  ['an undo', other('undo', {})],
  ['a note', other('note', { tooth: 46, text: 'يراقب' })],
  [
    'a typed diagnosis',
    other('diagnosis', {
      tooth: 46,
      diagnosis: { code: null, listVersion: null, kind: 'pulp', text: 'التهاب لب' },
    }),
  ],
  [
    'a diagnosis of the list',
    other('diagnosis', {
      tooth: 46,
      diagnosis: { code: 'pulp:normal', listVersion: '1', kind: 'pulp', text: 'لب سليم' },
    }),
  ],
  ['the dentition', other('dentition', { teeth: { dentition: 'mixed', milkTeeth: [55] } })],
  ['an answer on a merge', other('settle', { tooth: 26, keep: [nextId()] })],
])('%s is sent as the contract has it', (_, draft) => {
  const own = queued({ commandId: nextId(), draft, teeth: [26] }, { versions: new Map() }, []);
  expect(WriteTeethRequest.safeParse({ commands: [wireOf(own)] }).error).toBeUndefined();
});

it('every reason, detail and item has its words', () => {
  const keys = [
    ...IMPOSSIBLE.map((r) => `why_${r}`),
    ...DETAILS.map((d) => `detail_${d}`),
    ...EXTRACTION_REASONS.map((r) => `reason_${r}`),
    ...ITEMS.map((i) => `item_${i}`),
  ];
  expect(keys.filter((key) => !texts[key])).toEqual([]);
});
