// Slice B-01-05's contract check: what the fake mouth answers and what the screens send parse with
// the contract, and every reason, detail and item the server can name has its words.
import { DentalFavourites, Mouth, WriteTeethRequest, WriteTeethResult } from '@shifa/contracts';
import { DETAILS, EXTRACTION_REASONS, IMPOSSIBLE, ITEMS } from '@shifa/dental-chart';
import dental from '@shifa/i18n/locales/ar/dental.json' with { type: 'json' };
import { expect, it } from 'vitest';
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

it('every reason, detail and item has its words', () => {
  const keys = [
    ...IMPOSSIBLE.map((r) => `why_${r}`),
    ...DETAILS.map((d) => `detail_${d}`),
    ...EXTRACTION_REASONS.map((r) => `reason_${r}`),
    ...ITEMS.map((i) => `item_${i}`),
  ];
  expect(keys.filter((key) => !texts[key])).toEqual([]);
});
