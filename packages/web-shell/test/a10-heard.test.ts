// Slice A-10-04 (spec A-10 criteria 22, 32): whether a call was heard, as the board and «دوري» read
// it from the card, which screen is named at fault, and the moments at which it changes by itself.
import { describe, expect, it } from 'vitest';
import { confirmMoments, faultOf, heardOf, unheardOf } from '../src/queue/heard.ts';
import { fateOf } from '../src/queue/screen-sound.tsx';
import {
  at,
  HALL,
  IN_ROOM,
  LAST_CALL,
  NO_VOICE,
  SOUND_UNKNOWN,
  samerCard,
} from './a05-board-support.ts';
import { confirm, sound } from './a10-staff-support.ts';

const END = Date.parse(at('10:40'));
const cardWith = (over: Parameters<typeof confirm>[0], recallCount = 0) =>
  samerCard({
    inRoom: { ...IN_ROOM, recallCount },
    lastCall: { ...LAST_CALL, confirm: confirm(over) },
  });

describe('a call nobody confirmed', () => {
  it('says nothing without voice, while waiting, and once heard', () => {
    expect(unheardOf(samerCard(), END)).toBeNull();
    expect(unheardOf(samerCard({ lastCall: null }), END)).toBeNull();
    const waiting = cardWith({ state: 'waiting', confirmBy: at('10:40') });
    expect(unheardOf(waiting, END)).toBeNull();
    expect(unheardOf(cardWith({ state: 'heard' }), END)).toBeNull();
  });

  it('speaks when the server says so, or shortly after the wait when no word came', () => {
    expect(unheardOf(cardWith({ state: 'unconfirmed', cause: 'offline' }, 1), END)).toEqual({
      number: 12,
      at: at('10:31'),
      cause: 'offline',
      again: true,
    });
    const waiting = cardWith({ state: 'waiting', confirmBy: at('10:40') });
    expect(unheardOf(waiting, END + 2000)).toMatchObject({ cause: null, again: false });
    expect(confirmMoments([waiting])).toEqual([END, END + 2000]);
  });

  it('heard: when, and whether it took a recall', () => {
    expect(heardOf(cardWith({ state: 'heard' }))).toEqual({ at: at('10:31'), again: false });
    expect(heardOf(cardWith({ state: 'heard' }, 2))).toEqual({ at: at('10:31'), again: true });
    expect(heardOf(cardWith({ state: 'unconfirmed' }))).toBeNull();
  });
});

describe('the screen at fault', () => {
  const off = { ...HALL, status: 'offline' as const, lastSeenAt: at('10:20') };
  const other = { ...off, id: 'x', name: 'شاشة المدخل' };
  const voice = { ...NO_VOICE, enabled: true };

  it('is named only when it is one for certain', () => {
    expect(faultOf({ screens: [off], voice }, 'offline')).toEqual({
      name: HALL.name,
      since: at('10:20'),
    });
    expect(faultOf({ screens: [off, other], voice }, 'offline')).toBeNull();
    const silent = { ...other, sound: sound('on', { silentSince: at('10:31') }) };
    expect(faultOf({ screens: [off, silent], voice }, 'offline')?.name).toBe('شاشة المدخل');
    const shows = { ...other, sound: sound('show_only') };
    expect(faultOf({ screens: [off, shows], voice }, 'offline')?.name).toBe(HALL.name);
    expect(faultOf({ screens: [off], voice }, 'no_answer')).toBeNull();
    // Connected, says that it speaks, and answered nothing.
    const mute = { ...silent, status: 'online' as const };
    expect(faultOf({ screens: [HALL, mute], voice }, 'no_answer')?.name).toBe('شاشة المدخل');
    expect(faultOf({ screens: [HALL], voice }, 'no_answer')).toBeNull();
  });

  it('is the reception’s own window when that one is blocked', () => {
    const windowSound = sound('blocked', { silentSince: at('10:31') });
    expect(faultOf({ screens: [HALL], voice: { ...voice, windowSound } }, 'blocked')).toEqual({
      name: null,
      since: at('10:31'),
    });
  });
});

describe('what a screen did with its last call', () => {
  const call = (result: string, reason: string | null = null) =>
    ({ ...HALL.lastCall, result: { result, reason } }) as typeof HALL.lastCall;

  it('tells heard, silent, shown, late and no answer apart', () => {
    const on = sound('on');
    expect(fateOf(null, on, END)).toBe('none');
    expect(fateOf(call('voice'), on, END)).toBe('heard');
    expect(fateOf(call('chime', 'clip_missing'), on, END)).toBe('heard');
    expect(fateOf(call('silent', 'blocked'), on, END)).toBe('silent');
    expect(fateOf(call('silent', 'show_only'), on, END)).toBe('shown');
    expect(fateOf(call('missed', 'late'), on, END)).toBe('missed');
    expect(fateOf(HALL.lastCall, on, END)).toBe('unheard');
    expect(fateOf(HALL.lastCall, SOUND_UNKNOWN, Date.parse(at('10:31')))).toBe('unsaid');
    expect(fateOf(HALL.lastCall, sound('muted'), END)).toBe('unsaid');
  });
});
