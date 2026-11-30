// Playgrounds of the components A-04 added: CalendarGrid, SlotPicker, SwatchPicker and WeekStrip
// (playground.ts has the rest and the rules).
import { choose, flag, int, type Playground, pick, text } from './controls.ts';
import {
  COUNTS,
  DAY,
  FREE,
  GONE,
  QUEUES,
  ROOMS,
  SHIFTS,
  STRIP_CONFLICT,
  STRIP_EMPTY,
  STRIP_RAMADAN,
  STRIP_WEEK,
  TAKEN,
  WEEK,
} from './data-a04.ts';

export const A04_PLAYGROUNDS: Record<string, Playground> = {
  CalendarGrid: {
    // The month view is on the sheet: `view` is the board's own tweak.
    base: { 'aria-label': 'التقويم' },
    controls: [
      choose(
        'columns',
        { day: DAY, queues: QUEUES, week: WEEK, rooms: ROOMS, none: [] },
        { day: 'a day', queues: 'queues', week: 'a week', rooms: 'rooms', none: 'none' },
      ),
      int('from', 9),
      int('to', 14),
      text('now', '10:40'),
      flag('readOnly'),
      flag('loading'),
    ],
    scenarios: [
      { label: 'Queues', set: { columns: 'queues', from: 17, to: 21, now: '' } },
      { label: 'Week', set: { columns: 'week', to: 13, now: '' } },
      { label: 'Loading', set: { loading: true } },
    ],
  },
  SlotPicker: {
    base: { shifts: SHIFTS },
    remountAll: true,
    controls: [
      choose(
        'slots',
        { free: FREE, gone: GONE, taken: TAKEN, none: [] },
        { free: 'free times', gone: 'one just taken', taken: 'overbooking', none: 'none' },
      ),
      pick('mode', ['slots', 'queue']),
      text('defaultValue', '10:15'),
      text('meta', '20 د · كل 15 د'),
      text('foot', ''),
      flag('loading'),
    ],
    scenarios: [
      { label: 'Overbooking', set: { slots: 'taken' } },
      { label: 'Queue', set: { mode: 'queue', defaultValue: 'wed' } },
      { label: 'Loading', set: { loading: true } },
    ],
  },
  SwatchPicker: {
    base: { counts: COUNTS },
    remountAll: true,
    controls: [
      pick('defaultValue', ['indigo', 'teal', 'blue', 'plum', 'rose', 'amber', 'olive', 'slate']),
      text('label', 'اللون'),
      text('hint', ''),
      flag('disabled'),
    ],
    scenarios: [{ label: 'Read only', set: { disabled: true } }],
  },
  WeekStrip: {
    base: {},
    controls: [
      choose(
        'days',
        { week: STRIP_WEEK, conflict: STRIP_CONFLICT, ramadan: STRIP_RAMADAN, empty: STRIP_EMPTY },
        {
          week: 'with the other branch',
          conflict: 'a conflict',
          ramadan: 'a temporary week',
          empty: 'no hours',
        },
      ),
      int('from', 8),
      int('to', 24),
      text('otherLabel', 'فرع آخر (للعلم)'),
      flag('loading'),
    ],
    scenarios: [
      { label: 'Conflict', set: { days: 'conflict' } },
      { label: 'Loading', set: { loading: true } },
    ],
  },
};
