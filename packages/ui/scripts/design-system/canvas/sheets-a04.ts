// The sheets of the components A-04 added (A-04-01, approved by the owner 2026-11-30; built in
// A-04-06): CalendarGrid, SlotPicker, SwatchPicker and WeekStrip, every state of each, from the
// system's bundle. Data in data-a04.ts.
import {
  COUNTS,
  DAY,
  FREE,
  GONE,
  MONTH,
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
import { type SheetSpec, st } from './types.ts';

const CAL = { 'aria-label': 'التقويم', from: 9, to: 14 };
const HINT = 'ألوان لوحة الحجز الثابتة. الرقم: كم نوعًا يستعمل اللون.';

export const A04_SHEETS: SheetSpec[] = [
  {
    name: 'CalendarGrid',
    group: 'Scheduling',
    fill: true,
    layout: 'stack',
    desc: 'The appointments calendar: hours in rows and a column per doctor, day or room; working hours white, leave and closures hatched, blocks in their type’s booking colour (extra dashed, confirmed with a check, two at once side by side), the queue block «12 من 30», the now line; or a month of days. 64 px an hour, 48 compact; columns keep 150 px and scroll sideways.',
    play: 'Tab to a block, then ↑ ↓ within a column and ← → across; in the month, the arrows move a day and a week.',
    blocks: () => [
      {
        label: 'A day: two doctors, the now line, leave',
        cols: 1,
        items: [st({ ...CAL, columns: DAY, now: '10:40' }, 'day, by doctor')],
      },
      {
        label: 'Queues, a week, rooms',
        cols: 2,
        items: [
          st({ ...CAL, from: 17, to: 21, columns: QUEUES }, 'evening queues: one full'),
          st({ ...CAL, to: 13, columns: WEEK }, 'a doctor’s week: leave, today, a day off'),
          st({ ...CAL, to: 12, columns: ROOMS }, 'rooms: an icon in place of the avatar'),
          st({ ...CAL, to: 12, columns: DAY.slice(0, 1), readOnly: true }, 'read only'),
        ],
      },
      {
        label: 'The month',
        cols: 1,
        items: [st({ 'aria-label': 'كانون الأول 2026', view: 'month', weeks: MONTH }, 'month')],
      },
      {
        label: 'Loading, empty, a phone',
        cols: 2,
        items: [
          st({ ...CAL, loading: true }, 'loading'),
          st(
            {
              ...CAL,
              columns: [],
              empty: {
                title: 'لم تُضبط أوقات العمل بعد',
                description: 'لا يُحجز موعد قبل أن تُضبط أوقات عمل الأطباء.',
                action: 'اضبط أوقات العمل',
              },
            },
            'empty',
          ),
          st(
            { ...CAL, to: 12, columns: DAY.slice(0, 1), now: '10:40' },
            'a phone: one column',
            null,
            {
              w: 358,
            },
          ),
        ],
      },
    ],
  },
  {
    name: 'SlotPicker',
    group: 'Scheduling',
    fill: true,
    desc: 'The free times of one doctor, type and date, laid flat in the booking form and grouped by part of the day: chosen in the brand colour, taken (overbooking) dashed in the warning colour, gone (taken meanwhile) struck through; «أقرب وقت متاح» above. In queue mode the shifts of the date with a fill bar, «الرقم التالي 13 · ~18:36», or «ممتلئ».',
    play: 'Tab into the times, then the arrows choose in reading order; a gone time is skipped.',
    blocks: () => [
      {
        label: 'Times',
        cols: 2,
        items: [
          st(
            {
              slots: FREE,
              defaultValue: '10:15',
              meta: '20 د · كل 15 د',
              earliest: { label: 'أقرب وقت متاح: اليوم 09:15', note: 'أول وقت حر من الآن' },
              foot: 'الأوقات بتوقيت دمشق.',
            },
            '10:15 chosen, «أقرب وقت متاح»',
          ),
          st({ slots: FREE, meta: '20 د · كل 15 د' }, 'nothing chosen'),
          st({ slots: GONE }, 'gone: 10:15 taken meanwhile'),
          st(
            { slots: TAKEN, defaultValue: '10:15', label: 'كل الأوقات (المحجوز مميَّز)' },
            'overbooking: taken shown',
          ),
        ],
      },
      {
        label: 'Queue shifts, loading, empty',
        cols: 2,
        items: [
          st(
            { mode: 'queue', shifts: SHIFTS, defaultValue: 'wed' },
            'queue: the next number, a full shift',
          ),
          st({ slots: [], loading: true }, 'loading'),
          st(
            {
              slots: [],
              empty: {
                title: 'لا وقت متاحًا يوم الخميس 3 كانون الأول',
                description: 'أقرب يوم متاح: السبت 5 كانون الأول، 8 أوقات.',
                action: 'السبت 5 كانون الأول',
              },
            },
            'no time: the next free day',
          ),
          st({ slots: FREE, defaultValue: '09:45' }, 'a phone', null, { w: 358 }),
        ],
      },
    ],
  },
  {
    name: 'SwatchPicker',
    group: 'Scheduling',
    fill: true,
    desc: 'The colour of an appointment type: the eight fixed booking palette colours, each with its name written on it and how many types use it. The chosen one has a thick ring and heavier text. Four columns, two under 400 px.',
    play: 'Tab to the chosen colour, then the arrows choose in the reading direction.',
    blocks: () => [
      {
        label: 'States',
        cols: 2,
        items: [
          st(
            { defaultValue: 'indigo', counts: COUNTS, hint: HINT },
            '«نيلي» chosen, with usage counts',
          ),
          st({}, 'none chosen: a new type'),
          st(
            {
              defaultValue: 'plum',
              counts: COUNTS,
              disabled: true,
              hint: 'جلسة الدعم ترى ولا تغيّر.',
            },
            'disabled: read only',
          ),
          st({ defaultValue: 'olive', counts: COUNTS }, 'a phone: two columns', null, { w: 358 }),
        ],
      },
    ],
  },
  {
    name: 'WeekStrip',
    group: 'Scheduling',
    fill: true,
    desc: 'A doctor’s week at a glance, on the hours form: seven lanes from Saturday on the branch’s hours; by time in the brand colour, by queue dashed, the other branch hatched (read only), a conflict in the danger colour; the legend and the week’s days and hours below.',
    play: 'Nothing takes focus; each lane is read as its whole day in words.',
    blocks: () => [
      {
        label: 'Weeks',
        cols: 2,
        items: [
          st(
            { days: STRIP_WEEK, otherLabel: 'فرع الجميلية (للعلم، لا يُعدَّل هنا)' },
            'with the other branch',
          ),
          st({ days: STRIP_CONFLICT }, 'a conflict (409 shift_overlap)'),
          st({ days: STRIP_RAMADAN }, 'a temporary week, no other branch'),
          st({ days: STRIP_EMPTY, summary: 'لا ساعات بعد' }, 'a doctor without hours'),
          st({ days: [], loading: true }, 'loading'),
          st({ days: STRIP_WEEK }, 'a phone: a tick every 4 hours', null, { w: 358 }),
        ],
      },
    ],
  },
];
