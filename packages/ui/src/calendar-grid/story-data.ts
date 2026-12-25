// The data of CalendarGrid's stories (sheet A04SheetCalendarGrid): synthetic names only, from the
// generator in @shifa/testing (test/fixtures.ts). «مجمع النجار الطبي», Wednesday 2 December 2026.
import { DOCTORS, people } from '../../test/fixtures.ts';
import type { CalendarColumn, CalendarMonthDay, CalendarQueueRow } from './types.ts';

const P = people(12, { seed: 47 }).map((p) => p.name);
export const name = (i: number) => P[i] ?? '';
export const doctor = (i: number) => DOCTORS[i]?.name ?? '';

const H9_13 = [{ from: '09:00', to: '13:00' }];

export const LINA: CalendarColumn = {
  id: 'd1',
  title: doctor(0),
  sub: 'باطنية',
  work: H9_13,
  blocks: [
    {
      id: 'a1',
      from: '09:00',
      to: '09:20',
      title: name(0),
      sub: 'استشارة جديدة',
      hue: 'teal',
      confirmed: true,
    },
    { id: 'a2', from: '09:30', to: '09:45', title: name(1), sub: 'مراجعة', hue: 'blue' },
    {
      id: 'a3',
      from: '10:15',
      to: '10:35',
      title: name(2),
      sub: 'استشارة جديدة',
      hue: 'teal',
      lane: 0,
    },
    {
      id: 'a4',
      from: '10:15',
      to: '10:30',
      title: name(3),
      sub: 'مراجعة',
      hue: 'blue',
      extra: true,
      lane: 1,
    },
    { id: 'a5', from: '11:00', to: '11:45', title: name(4), sub: 'إجراء صغير', hue: 'amber' },
  ],
};

export const BASEL: CalendarColumn = {
  id: 'd2',
  title: doctor(1),
  sub: 'أطفال',
  work: [{ from: '10:00', to: '14:00' }],
  shades: [{ from: '12:00', to: '14:00', label: 'إجازة' }],
  blocks: [
    {
      id: 'b1',
      from: '10:00',
      to: '11:00',
      title: name(5),
      sub: 'إجراء صغير',
      hue: 'amber',
      confirmed: true,
    },
  ],
};

export const SAMER: CalendarColumn = {
  id: 'd3',
  title: doctor(2),
  sub: 'قلبية',
  work: H9_13,
  blocks: [
    { id: 'c1', from: '09:00', to: '09:30', title: name(6), sub: 'تخطيط قلب', hue: 'plum' },
    {
      id: 'c4',
      from: '10:00',
      to: '11:00',
      title: name(9),
      sub: 'فحص',
      hue: 'olive',
      awaiting: true,
    },
    { id: 'c2', from: '11:30', to: '12:00', title: name(7), sub: 'فحص', hue: 'olive' },
    { id: 'c3', from: '12:00', to: '13:00', title: name(8), sub: 'جلسة', hue: 'rose', extra: true },
  ],
};

const ROWS: CalendarQueueRow[] = [5, 6, 7, 8, 9].map((i, n) => ({ n: n + 1, name: name(i) }));

export const QUEUES: CalendarColumn[] = [
  {
    id: 'q1',
    title: doctor(2),
    sub: 'الأربعاء',
    work: [{ from: '17:00', to: '21:00' }],
    queues: [
      {
        id: 'q1',
        from: '17:00',
        to: '21:00',
        label: 'دور مسائي',
        taken: 12,
        capacity: 30,
        rows: ROWS,
        more: '+ 7 أرقام أخرى',
      },
    ],
  },
  {
    id: 'q2',
    title: doctor(3),
    sub: 'الأربعاء',
    work: [{ from: '17:00', to: '20:00' }],
    queues: [
      {
        id: 'q2',
        from: '17:00',
        to: '20:00',
        label: 'دور مسائي',
        taken: 20,
        capacity: 20,
        rows: [...ROWS.slice(0, 3), { n: 21, name: name(10), extra: true }],
        more: '+ 17 رقمًا',
      },
    ],
  },
];

export const WEEK: CalendarColumn[] = [
  {
    id: 's',
    dayNumber: '28',
    title: 'السبت',
    sub: '28/11',
    work: H9_13,
    blocks: [{ id: 'w1', from: '09:15', to: '09:35', title: name(0), sub: 'استشارة', hue: 'teal' }],
  },
  {
    id: 'n',
    dayNumber: '29',
    title: 'الأحد',
    sub: '29/11',
    work: H9_13,
    blocks: [{ id: 'w2', from: '10:00', to: '10:15', title: name(1), hue: 'blue' }],
  },
  {
    id: 't',
    dayNumber: '1',
    title: 'الثلاثاء',
    sub: '01/12',
    shades: [{ from: '09:00', to: '13:00', label: 'إجازة' }],
  },
  {
    id: 'w',
    dayNumber: '2',
    title: 'الأربعاء',
    sub: '02/12',
    today: true,
    work: H9_13,
    blocks: [
      { id: 'w3', from: '09:00', to: '10:00', title: name(2), sub: 'تخطيط قلب', hue: 'plum' },
    ],
  },
  { id: 'f', dayNumber: '4', title: 'الجمعة', sub: '04/12', offLabel: 'لا دوام' },
];

export const ROOMS: CalendarColumn[] = [
  {
    id: 'r1',
    icon: 'house',
    title: 'غرفة 1',
    sub: 'غرفة',
    work: [{ from: '09:00', to: '12:00' }],
    blocks: [
      { id: 'r1a', from: '09:00', to: '10:00', title: name(0), sub: doctor(0), hue: 'teal' },
    ],
  },
  {
    id: 'r2',
    icon: 'syringe',
    title: 'غرفة الإجراءات',
    sub: 'غرفة',
    work: [{ from: '09:00', to: '12:00' }],
    blocks: [
      { id: 'r2a', from: '10:00', to: '11:00', title: name(5), sub: doctor(1), hue: 'amber' },
    ],
  },
  {
    id: 'r3',
    icon: 'heart-organ',
    title: 'جهاز التخطيط',
    sub: 'جهاز',
    work: [{ from: '09:00', to: '12:00' }],
    blocks: [
      { id: 'r3a', from: '09:00', to: '10:00', title: name(6), sub: doctor(2), hue: 'plum' },
    ],
  },
];

/** Five weeks from Saturday 28/11/2026: today, a leave, a holiday, Fridays off, a queue's fill. */
export function month(): CalendarMonthDay[][] {
  const weeks: CalendarMonthDay[][] = [];
  for (let r = 0; r < 5; r++) {
    const row: CalendarMonthDay[] = [];
    for (let c = 0; c < 7; c++) {
      const i = r * 7 + c;
      const inMonth = i >= 3 && i < 34;
      const n = i < 3 ? 28 + i : inMonth ? i - 2 : 1;
      const date =
        i < 3
          ? `2026-11-${String(n)}`
          : inMonth
            ? `2026-12-${String(n).padStart(2, '0')}`
            : '2027-01-01';
      const day: CalendarMonthDay = { date, label: String(n), outside: !inMonth };
      if (c === 6) {
        day.off = true;
        day.marks = [{ text: 'لا دوام' }];
      } else if (inMonth && n === 6) {
        day.closed = true;
        day.marks = [{ text: 'عطلة رسمية', kind: 'closure' }];
      } else day.count = `${String(((i * 7) % 13) + 2)} موعدًا`;
      if (inMonth && n === 1) day.marks = [{ text: 'إجازة', kind: 'leave' }];
      if (inMonth && n === 2) {
        day.today = true;
        day.fill = 0.4;
      }
      if (inMonth && n === 7) day.fill = 1;
      row.push(day);
    }
    weeks.push(row);
  }
  return weeks;
}
