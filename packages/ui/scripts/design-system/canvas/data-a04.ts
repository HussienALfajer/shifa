// Synthetic data of the A-04 sheets (sheets-a04.ts) and their playgrounds: patients and doctors
// from the canvas's own invented names (data.ts). Never a real person. Wednesday 2 December 2026,
// «مجمع النجار الطبي», فرع الشهباء.
import { DOCTORS, PATIENTS } from './data.ts';

export const name = (i: number) => PATIENTS[i % PATIENTS.length]?.label ?? '';
const doctor = (i: number) => DOCTORS[i]?.label ?? '';
const H9_13 = [{ from: '09:00', to: '13:00' }];

export const DAY = [
  {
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
      { id: 'a5', from: '11:00', to: '12:00', title: name(4), sub: 'إجراء صغير', hue: 'amber' },
    ],
  },
  {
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
        hue: 'plum',
        confirmed: true,
      },
    ],
  },
];

const ROWS = [0, 1, 2, 3].map((i) => ({ n: i + 1, name: name(i) }));

export const QUEUES = [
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
        more: '+ 8 أرقام أخرى',
      },
    ],
  },
  {
    id: 'q2',
    title: doctor(0),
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
        rows: [...ROWS.slice(0, 2), { n: 21, name: name(5), extra: true }],
        more: '+ 18 رقمًا',
      },
    ],
  },
];

export const WEEK = [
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

export const ROOMS = [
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
];

/** Five weeks from Saturday 28/11/2026: today, a leave, a holiday, Fridays off, a queue's fill. */
export const MONTH = Array.from({ length: 5 }, (_, r) =>
  Array.from({ length: 7 }, (_, c) => {
    const i = r * 7 + c;
    const inMonth = i >= 3 && i < 34;
    const n = i < 3 ? 28 + i : inMonth ? i - 2 : 1;
    const day: Record<string, unknown> = {
      date: `d${String(i)}`,
      label: String(n),
      outside: !inMonth,
    };
    if (c === 6) Object.assign(day, { off: true, marks: [{ text: 'لا دوام' }] });
    else if (inMonth && n === 6)
      Object.assign(day, { closed: true, marks: [{ text: 'عطلة رسمية', kind: 'closure' }] });
    else day['count'] = `${String(((i * 7) % 13) + 2)} موعدًا`;
    if (inMonth && n === 1) day['marks'] = [{ text: 'إجازة', kind: 'leave' }];
    if (inMonth && n === 2) Object.assign(day, { today: true, fill: 0.4 });
    return day;
  }),
);

const MORNING = ['09:15', '09:30', '09:45', '10:15', '10:30', '11:00', '11:15', '11:45'];
export const FREE = [...MORNING, '12:00', '12:15', '12:30'].map((time) => ({ time }));
export const GONE = MORNING.map((time) => (time === '10:15' ? { time, state: 'gone' } : { time }));
export const TAKEN = ['09:00', '09:15', '09:30', '09:45', '10:00', '10:15', '10:30', '10:45'].map(
  (time) =>
    ['09:00', '09:30', '10:00', '10:15'].includes(time) ? { time, state: 'taken' } : { time },
);
export const SHIFTS = [
  {
    id: 'wed',
    title: 'الأربعاء 2 كانون الأول · 17:00–21:00',
    sub: 'دور مسائي · 12 من 30 محجوز',
    taken: 12,
    capacity: 30,
    next: 13,
    eta: '18:36',
  },
  {
    id: 'mon',
    title: 'الاثنين 7 كانون الأول · 17:00–21:00',
    sub: 'دور مسائي · 30 من 30 محجوز',
    taken: 30,
    capacity: 30,
  },
];

export const COUNTS = { teal: 1, blue: 1, plum: 2, rose: 1, amber: 1, olive: 1 };

const AM = { from: '09:00', to: '13:00', kind: 'slot' };
const PM = { from: '17:00', to: '21:00', kind: 'queue' };
export const STRIP_WEEK = [
  [AM],
  [AM],
  [AM, PM],
  [AM, { from: '17:00', to: '20:00', kind: 'other' }],
  [AM, PM],
  [AM, { from: '16:00', to: '19:00', kind: 'other' }],
  [],
];
export const STRIP_CONFLICT = [
  [AM],
  [AM],
  [AM, PM],
  [
    AM,
    { from: '16:00', to: '20:00', kind: 'conflict' },
    { from: '17:00', to: '20:00', kind: 'other' },
  ],
  [AM, PM],
  [AM],
  [],
];
const R = { from: '10:00', to: '14:00', kind: 'slot' };
const N = { from: '20:30', to: '23:30', kind: 'queue' };
export const STRIP_RAMADAN = [[R], [R], [N], [R], [N], [R], []];
export const STRIP_EMPTY = [[], [], [], [], [], [], []];
