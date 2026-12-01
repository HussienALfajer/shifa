// The client-only rules of A-04-08 part 2 (criteria 2, 3, 30; gaps 34, 36): the type form's
// checks and what an edit sends, moving a room in its order, and the zone list (the short list
// first, every zone the browser knows by search, Arabic city labels, the offsets).
import { matchesWordStart } from '@shifa/contracts/fold-arabic';
import type { SchedulingKey } from '@shifa/i18n';
import { createI18n } from '@shifa/i18n/runtime';
import { describe, expect, it } from 'vitest';
import { moveRoom } from '../src/scheduling/rooms/room-draft.ts';
import { checkTypeDraft, newTypeDraft, typeDraftOf } from '../src/scheduling/types/type-draft.ts';
import { SHORT_ZONES, zoneLabel, zoneOptions } from '../src/scheduling/zones.ts';
import { TYPES } from './a04s-setup-support.ts';

const t = createI18n().getFixedT('ar', 'scheduling');
const text = (key: SchedulingKey, values?: Record<string, unknown>) => t(key, values ?? {});

describe('the type form’s checks (criterion 3)', () => {
  it('a name, a duration of 5–240 and a buffer of 0–60', () => {
    const ok = { ...newTypeDraft(), name: 'قلع سن' };
    expect(checkTypeDraft(ok).size).toBe(0);
    expect(checkTypeDraft({ ...ok, name: '   ' }).get('name')).toBe('required');
    expect(checkTypeDraft({ ...ok, durationMinutes: 4 }).get('durationMinutes')).toBe('range');
    expect(checkTypeDraft({ ...ok, durationMinutes: 241 }).get('durationMinutes')).toBe('range');
    expect(checkTypeDraft({ ...ok, durationMinutes: null }).get('durationMinutes')).toBe(
      'required',
    );
    expect(checkTypeDraft({ ...ok, bufferMinutes: 61 }).get('bufferMinutes')).toBe('range');
  });

  it('«أطباء بعينهم» needs at least one doctor', () => {
    const some = { ...newTypeDraft(), name: 'حشوة', allDoctors: false, doctorIds: [] };
    expect(checkTypeDraft(some).get('doctorIds')).toBe('required');
  });

  it('an edit starts from the stored type: its doctors, rooms and colour', () => {
    const stored = TYPES[1];
    if (!stored) throw new Error('no fixture');
    const d = typeDraftOf(stored);
    expect(d).toMatchObject({
      name: stored.name,
      colour: 'plum',
      allDoctors: false,
      doctorIds: stored.doctorIds,
      roomIds: stored.roomIds,
    });
  });
});

describe('the rooms’ order (gap 34)', () => {
  it('moves one room up or down; the ends stay', () => {
    const ids = ['a', 'b', 'c'];
    expect(moveRoom(ids, 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(moveRoom(ids, 'b', 1)).toEqual(['a', 'c', 'b']);
    expect(moveRoom(ids, 'a', -1)).toEqual(ids);
    expect(moveRoom(ids, 'c', 1)).toEqual(ids);
  });
});

describe('the zone list (criterion 30, gap 36)', () => {
  const options = zoneOptions(text);

  it('the short list first, led by Damascus, with the country and the offset', () => {
    expect(SHORT_ZONES[0]).toBe('Asia/Damascus');
    expect(options.slice(0, SHORT_ZONES.length).map((o) => o.value)).toEqual([...SHORT_ZONES]);
    const damascus = options[0]?.label ?? '';
    expect(damascus).toContain('دمشق');
    expect(damascus).toContain('سوريا');
    expect(damascus).toContain('UTC+3');
  });

  it('a zone with summer time says both offsets', () => {
    const beirut = options.find((o) => o.value === 'Asia/Beirut')?.label ?? '';
    expect(beirut).toContain('بيروت');
    expect(beirut).toContain('UTC+2');
    expect(beirut).toContain('صيفًا');
  });

  it('every zone the browser knows, found by its Arabic or its own city name', () => {
    expect(options.length).toBeGreaterThanOrEqual(Intl.supportedValuesOf('timeZone').length);
    expect(new Set(options.map((o) => o.value)).size).toBe(options.length);
    const found = (q: string) => options.filter((o) => matchesWordStart(o.label, q));
    expect(found('بير').map((o) => o.value)).toContain('Asia/Beirut');
    expect(found('القاهرة').map((o) => o.value)).toContain('Africa/Cairo');
    expect(found('Tokyo').map((o) => o.value)).toContain('Asia/Tokyo');
  });

  it('the card’s label: the city and the offset', () => {
    expect(zoneLabel(text, 'Europe/Istanbul')).toBe('إسطنبول (UTC+3)');
  });
});
