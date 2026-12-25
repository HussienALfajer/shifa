// Slice A-10-05: the changes of «الصوت» before they are saved (spec A-10 criteria 25, 27, 36, 38, 39):
// a patch over the branch's document, its periods' problems, what goes to the server, and the lines
// of «عدّلها غيرك».
import { SaveQueueVoice } from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import {
  changed,
  correctionOf,
  type DraftPeriod,
  draftOf,
  newPeriod,
  periodProblems,
  saveBody,
} from '../src/voice/settings/draft.ts';
import { staleLines } from '../src/voice/settings/stale.ts';
import { BRANCH } from './a04-support.ts';
import { ROOM_A, ROOM_B, ROOM_C, voiceSettings } from './a10v-support.ts';

const period = (key: string, from: string | null, to: string | null): DraftPeriod => ({
  key,
  from,
  to,
  volume: 50,
  silent: false,
});

describe('the patch', () => {
  it('keeps nothing of what went back to how it was', () => {
    expect(changed(voiceSettings(), { volume: 80, rooms: { [ROOM_A]: 'd.clinic.3' } })).toBeNull();
    expect(changed(voiceSettings(), { volume: 70 })).toEqual({ volume: 70 });
  });

  it('a renamed room found right is a change of its own, and its mark goes', () => {
    const settings = voiceSettings();
    settings.rooms = settings.rooms.map((r) =>
      r.roomId === ROOM_A ? { ...r, renamedFrom: 'العيادة 9' } : r,
    );
    const patch = { rooms: { [ROOM_A]: 'd.clinic.3' } };
    expect(changed(settings, patch)).toEqual(patch);
    expect(draftOf(settings, patch).rooms[0]?.renamedFrom).toBeNull();
  });

  it('two rooms with one phrase name each other', () => {
    const draft = draftOf(voiceSettings(), { rooms: { [ROOM_B]: 'd.clinic.3' } });
    expect(draft.rooms[0]?.sharedWith).toEqual([{ roomId: ROOM_B, name: 'العيادة 4' }]);
    expect(draft.rooms[1]?.sharedWith).toEqual([{ roomId: ROOM_A, name: 'العيادة 3' }]);
  });

  it('is sent whole, with the touched rooms and screens only', () => {
    const body = saveBody(BRANCH, voiceSettings(), {
      rooms: { [ROOM_C]: 'd.place.laboratory' },
      screens: { window: { speaks: true, correction: -20 } },
    });
    expect(SaveQueueVoice.safeParse(body).success).toBe(true);
    expect(body.rooms).toEqual([{ roomId: ROOM_C, phraseKey: 'd.place.laboratory' }]);
    expect(body.screens).toEqual([{ screenId: null, speaks: true, correction: -20 }]);
    expect(body.periods).toEqual([{ from: '13:00', to: '15:00', volume: 40 }]);
  });

  it('a correction is in tens between −50 and 50', () => {
    expect([14, -16, 90, -90, -4, null].map(correctionOf)).toEqual([10, -20, 50, -50, 0, 0]);
  });
});

describe('the periods', () => {
  it('two that overlap are both named, over midnight too', () => {
    const problems = periodProblems([period('a', '22:00', '02:00'), period('b', '01:00', '03:00')]);
    expect([...problems]).toEqual([
      ['a', 'periods_overlap'],
      ['b', 'periods_overlap'],
    ]);
    expect(
      periodProblems([period('a', '13:00', '14:00'), period('b', '14:00', '15:00')]).size,
    ).toBe(0);
  });

  it('one without a time, and one without a length', () => {
    const problems = periodProblems([period('a', null, '10:00'), period('b', '10:00', '10:00')]);
    expect(problems.get('a')).toBe('incomplete');
    expect(problems.get('b')).toBe('period_empty');
  });

  it('a new one takes the first free hour from noon', () => {
    expect(newPeriod([period('a', '11:30', '13:30')], 'n')).toMatchObject({
      from: '14:00',
      to: '15:00',
    });
  });
});

describe('what another person saved', () => {
  it('stands beside this page’s, line by line', () => {
    const basis = voiceSettings();
    const theirs = voiceSettings({ volume: 60, times: 2, updatedAt: '2026-12-02T08:00:00.000Z' });
    expect(staleLines(basis, theirs, { volume: 90 })).toEqual([
      { what: 'times', theirs: 2, mine: null },
      { what: 'volume', theirs: 60, mine: 90 },
    ]);
    expect(staleLines(basis, voiceSettings({ updatedAt: null }), { volume: 90 })).toEqual([]);
  });
});
