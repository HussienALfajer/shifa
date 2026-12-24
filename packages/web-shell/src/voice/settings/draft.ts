// What was changed on «الصوت» and not saved yet (slice A-10-05; spec A-10 criteria 27, 36, 39): a patch
// over the branch's document, so what somebody else saved meanwhile stays wherever this page did not
// touch it. A room is sent only when its phrase was set or found right here: the server takes a room
// sent as looked at, and would drop «تغيّر اسم الغرفة» for one nobody checked. Pure.
import type { SaveQueueVoice, VoiceRoom, VoiceScreen, VoiceSettings } from '@shifa/contracts';
import { VOICE_RULES, type VoicePeriodProblem, voicePeriods } from '@shifa/contracts';

/** A period while it is typed: a time may be empty, and «صامت» keeps the volume it had. */
export interface DraftPeriod {
  /** Its row's place on the page, whatever is added or removed around it. */
  key: string;
  from: string | null;
  to: string | null;
  volume: number;
  silent: boolean;
}

export interface Patch {
  enabled?: boolean;
  times?: number;
  volume?: number;
  periods?: readonly DraftPeriod[];
  /** Room → its phrase, set or found right. */
  rooms?: Readonly<Record<string, string | null>>;
  /** Screen → how it sounds; the reception's window is `WINDOW`. */
  screens?: Readonly<Record<string, { speaks: boolean; correction: number }>>;
}

/** The reception's window has no id. */
export const WINDOW = 'window';
export const screenKey = (screenId: string | null) => screenId ?? WINDOW;

/** The document with the patch on it, as the page draws it. */
export interface Draft extends Omit<VoiceSettings, 'periods'> {
  periods: readonly DraftPeriod[];
}

/** What a silent period speaks at when «صامت» is taken off. */
const PERIOD_VOLUME = 50;

const draftPeriods = (settings: VoiceSettings): DraftPeriod[] =>
  settings.periods.map((p, i) => ({
    key: `saved-${String(i)}`,
    from: p.from,
    to: p.to,
    volume: p.volume ?? PERIOD_VOLUME,
    silent: p.volume === null,
  }));

export function draftOf(settings: VoiceSettings, patch: Patch): Draft {
  const phraseOf = (room: VoiceRoom) => {
    const set = patch.rooms?.[room.roomId];
    return set === undefined ? room.phraseKey : set;
  };
  const rooms = settings.rooms.map((room) => {
    const phraseKey = phraseOf(room);
    return {
      ...room,
      phraseKey,
      renamedFrom: patch.rooms?.[room.roomId] === undefined ? room.renamedFrom : null,
      sharedWith:
        phraseKey === null
          ? []
          : settings.rooms
              .filter((other) => other.roomId !== room.roomId && phraseOf(other) === phraseKey)
              .map(({ roomId, name }) => ({ roomId, name })),
    };
  });
  return {
    ...settings,
    enabled: patch.enabled ?? settings.enabled,
    times: patch.times ?? settings.times,
    volume: patch.volume ?? settings.volume,
    periods: patch.periods ?? draftPeriods(settings),
    rooms,
    screens: settings.screens.map((s) => ({ ...s, ...patch.screens?.[screenKey(s.screenId)] })),
  };
}

const bare = (p: DraftPeriod) =>
  JSON.stringify([p.from, p.to, p.silent ? null : p.volume] satisfies unknown[]);

/** The patch without what is as it was; null when nothing is left of it. */
export function changed(settings: VoiceSettings, patch: Patch): Patch | null {
  const left: Patch = {};
  if (patch.enabled !== undefined && patch.enabled !== settings.enabled)
    left.enabled = patch.enabled;
  if (patch.times !== undefined && patch.times !== settings.times) left.times = patch.times;
  if (patch.volume !== undefined && patch.volume !== settings.volume) left.volume = patch.volume;
  if (
    patch.periods !== undefined &&
    patch.periods.map(bare).join() !== draftPeriods(settings).map(bare).join()
  )
    left.periods = patch.periods;
  const rooms = Object.entries(patch.rooms ?? {}).filter(([id, phraseKey]) => {
    const room = settings.rooms.find((r) => r.roomId === id);
    return room && (room.phraseKey !== phraseKey || room.renamedFrom !== null);
  });
  if (rooms.length > 0) left.rooms = Object.fromEntries(rooms);
  const screens = Object.entries(patch.screens ?? {}).filter(([key, set]) => {
    const screen = settings.screens.find((s) => screenKey(s.screenId) === key);
    return screen && (screen.speaks !== set.speaks || screen.correction !== set.correction);
  });
  if (screens.length > 0) left.screens = Object.fromEntries(screens);
  return Object.keys(left).length === 0 ? null : left;
}

export const patchRoom = (patch: Patch, roomId: string, phraseKey: string | null): Patch => ({
  ...patch,
  rooms: { ...patch.rooms, [roomId]: phraseKey },
});

export const patchScreen = (
  patch: Patch,
  screen: VoiceScreen,
  set: Partial<{ speaks: boolean; correction: number }>,
): Patch => ({
  ...patch,
  screens: {
    ...patch.screens,
    [screenKey(screen.screenId)]: {
      speaks: screen.speaks,
      correction: screen.correction,
      ...set,
    },
  },
});

/** The rooms without a phrase whose name says a ready one (criterion 39). */
export const suggestions = (rooms: readonly VoiceRoom[]): VoiceRoom[] =>
  rooms.filter((r) => r.phraseKey === null && r.suggestedKey !== null);

export type PeriodProblem = VoicePeriodProblem | 'incomplete';

/** The typed periods that hold both times, as the shared rules read them. */
export function wholePeriods(periods: readonly DraftPeriod[]) {
  return periods.flatMap(({ key, from, to, volume, silent }) =>
    from === null || to === null ? [] : [{ key, from, to, volume: silent ? null : volume }],
  );
}

/** What is wrong with each period, by its key. */
export function periodProblems(periods: readonly DraftPeriod[]): Map<string, PeriodProblem> {
  const whole = wholePeriods(periods);
  const problems = new Map<string, PeriodProblem>(
    periods.filter((p) => p.from === null || p.to === null).map((p) => [p.key, 'incomplete']),
  );
  for (const { index, reason } of voicePeriods(whole)) {
    const period = whole[index];
    if (period) problems.set(period.key, reason);
  }
  return problems;
}

const HOURS = 24;
const FIRST_HOUR = 12;
const clock = (hour: number) => `${String(hour % HOURS).padStart(2, '0')}:00`;

/** A new period: the first free hour from noon on. */
export function newPeriod(periods: readonly DraftPeriod[], key: string): DraftPeriod {
  const whole = wholePeriods(periods);
  for (let i = 0; i < HOURS; i += 1) {
    const hour = FIRST_HOUR + i;
    const [from, to] = [clock(hour), clock(hour + 1)];
    const issues = voicePeriods([{ from, to, volume: PERIOD_VOLUME }, ...whole.slice(0, 3)]);
    if (!issues.some((issue) => issue.index === 0))
      return { key, from, to, volume: PERIOD_VOLUME, silent: false };
  }
  return { key, from: null, to: null, volume: PERIOD_VOLUME, silent: false };
}

/** The save of `patch` over the document it was made on. */
export function saveBody(branchId: string, settings: VoiceSettings, patch: Patch): SaveQueueVoice {
  const draft = draftOf(settings, patch);
  return {
    branchId,
    expectedUpdatedAt: settings.updatedAt,
    enabled: draft.enabled,
    times: draft.times,
    volume: draft.volume,
    periods: wholePeriods(draft.periods).map(({ from, to, volume }) => ({ from, to, volume })),
    rooms: draft.rooms
      .filter((r) => patch.rooms?.[r.roomId] !== undefined)
      .map(({ roomId, phraseKey }) => ({ roomId, phraseKey })),
    screens: draft.screens
      .filter((s) => patch.screens?.[screenKey(s.screenId)] !== undefined)
      .map(({ screenId, speaks, correction }) => ({ screenId, speaks, correction })),
  };
}

/** A correction as the server takes it: in tens, between −50 and 50. */
export function correctionOf(typed: number | null): number {
  const tens = Math.round((typed ?? 0) / VOICE_RULES.step) * VOICE_RULES.step;
  const max = VOICE_RULES.correctionMax;
  // `|| 0`: a small negative number rounds to −0.
  return Math.min(max, Math.max(-max, tens)) || 0;
}
