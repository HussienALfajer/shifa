// Slice A-10-04: what the staff pages' tests share: a branch that calls by voice, the state of a
// screen's sound, and a doctor's last call with what is known of it. Synthetic data only.
import { AID } from './a04-support.ts';
import {
  at,
  type Card,
  HALL,
  IN_ROOM,
  LAST_CALL,
  SCREEN_DOOR,
  samerCard,
  type Today,
  today,
} from './a05-board-support.ts';

type Voice = Today['voice'];
type Sound = Voice['windowSound'];
type Confirm = NonNullable<NonNullable<Card['lastCall']>['confirm']>;

export const sound = (state: Sound['state'], extra: Partial<Sound> = {}): Sound => ({
  state,
  percent: null,
  until: null,
  silentSince: null,
  packVersion: '2026.1',
  ...extra,
});

export const confirm = (extra: Partial<Confirm> = {}): Confirm => ({
  state: 'waiting',
  results: [],
  confirmBy: at('10:32'),
  cause: null,
  ...extra,
});

/** The branch calls by voice; its reception window may speak, and is closed. */
export const voiceOn = (extra: Partial<Voice> = {}): Voice => ({
  enabled: true,
  mutedUntil: null,
  mutedByName: null,
  windowSound: sound('unknown'),
  window: { speaks: true, volume: 80, quiet: [] } as unknown as Voice['window'],
  ...extra,
});

export const DOOR = {
  ...HALL,
  id: SCREEN_DOOR,
  name: 'شاشة المدخل',
  sound: sound('on'),
  lastCall: null,
};
export const HALL_ON = { ...HALL, sound: sound('on') };

/** The first doctor's card after the call of 12 to «العيادة 3» at 10:31. */
export const calledCard = (extra: Partial<Confirm> = {}, recallCount = 0): Card =>
  samerCard({
    inRoom: { ...IN_ROOM, recallCount },
    lastCall: { ...LAST_CALL, confirm: confirm(extra) },
  });

/** The same card just after a recall: its new call waits for an answer. */
export const recalledCard = (): Card => ({
  ...calledCard({ confirmBy: at('10:41') }, 1),
  version: 8,
});

/** A second doctor's card whose call nobody confirmed. */
export const otherCard = (): Card => ({
  ...calledCard({ state: 'unconfirmed', cause: 'no_answer' }),
  queueId: AID(159),
  doctor: { memberId: AID(119), name: 'د. الثاني' },
  room: { id: AID(139), name: 'العيادة 7', source: 'default' },
  lastCall: {
    ...LAST_CALL,
    callId: AID(178),
    number: 5,
    at: at('10:30'),
    confirm: confirm({ state: 'unconfirmed', cause: 'no_answer' }),
  },
});

export const speakingDay = (extra: Partial<Today> = {}): Today =>
  today({
    cards: [calledCard({ state: 'heard' })],
    screens: [HALL_ON, DOOR],
    voice: voiceOn(),
    ...extra,
  });
