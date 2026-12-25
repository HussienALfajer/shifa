// The calendar answers drawn as CalendarGrid data (slice A-04-07 part 4; `A04Calendar`): a column
// per doctor (white working bands, hatched leave and closures, blocks in the type's colour, the
// queue with its numbers), per room (the doctor on each block) or per day of a doctor's week; the
// hours a day covers (backlog A-04-06 N2); the month's weeks. Times are the branch zone's.

import type { Schemas } from '@shifa/api-client-ts';
import type { CalendarBlock, CalendarColumn, CalendarMonthDay } from '@shifa/ui';
import type { CalendarCard } from '../data.ts';
import { reasonWord } from '../needs-moving/words.ts';
import { hueOf, statusLook } from '../status.ts';
import { type AppointmentText, isOnline, joined, SOURCE_WORD, weekdayWord } from '../text.ts';
import { dayMonth, hoursToCover, wallClock } from '../time.ts';

type Column = Pick<Schemas['CalendarDoctor'], 'shifts' | 'blocked' | 'appointments' | 'queues'>;

/** Two at once side by side: an appointment starting inside the one before takes the second lane. */
function blocksOf(cards: readonly CalendarCard[], zone: string, sub: (c: CalendarCard) => string) {
  const out: CalendarBlock[] = [];
  let lastEnd = '';
  for (const c of cards) {
    const from = wallClock(c.start, zone);
    const to = wallClock(c.end, zone);
    const overlaps = lastEnd !== '' && from < lastEnd;
    out.push({
      id: c.id,
      from,
      to,
      title: c.patient.displayName,
      sub: sub(c),
      hue: hueOf(c.type.colour),
      extra: c.overbooked,
      confirmed: statusLook(c.status).confirmed,
      ...(c.approval === null ? {} : { awaiting: true }),
      ...(overlaps ? { lane: 1 as const } : {}),
      href: `#${c.id}`,
    });
    if (overlaps) {
      const before = out.at(-2);
      if (before) before.lane = 0;
    }
    if (to > lastEnd) lastEnd = to;
  }
  return out;
}

function shadesOf(text: AppointmentText, column: Column) {
  return column.blocked.map((b) => ({
    from: b.start,
    to: b.end,
    label:
      b.kind === 'leave' ? text('leaveWord') : (reasonWord(text, b.reason) ?? text('closureTitle')),
    icon: b.kind === 'leave' ? ('calendar' as const) : ('buildings' as const),
  }));
}

function queuesOf(text: AppointmentText, id: string, column: Column) {
  return column.queues.map((q) => ({
    id: `${id}-${q.start}`,
    from: q.start,
    to: q.end,
    label: text('queueLabel'),
    taken: q.taken,
    capacity: q.capacity,
    rows: q.numbers.map((n) => ({ n: n.number, name: n.patientName, extra: n.overbooked })),
  }));
}

function body(
  text: AppointmentText,
  id: string,
  column: Column,
  zone: string,
  sub: (c: CalendarCard) => string,
) {
  const off = column.shifts.length === 0 && column.blocked.length === 0;
  return {
    work: column.shifts.map((s) => ({ from: s.start, to: s.end })),
    shades: shadesOf(text, column),
    blocks: blocksOf(column.appointments, zone, sub),
    queues: queuesOf(text, id, column),
    ...(off ? { offLabel: text('dayOff') } : {}),
  };
}

/** «استشارة جديدة · ويب · ملف مشابه» (A-11a-05). */
function typeLine(text: AppointmentText, c: CalendarCard): string {
  return joined(
    c.type.name,
    isOnline(c.source) ? text(SOURCE_WORD[c.source]) : '',
    c.similar === true ? text('similarMark') : '',
  );
}

const HELD = 'hold:';

/** The held time a pressed block stands for, or null for an appointment. */
export const heldOf = (day: Schemas['CalendarDay'] | undefined, blockId: string) =>
  day?.holds.find((h) => blockId === `${HELD}${h.doctorId}:${h.startsAt}`) ?? null;

/** Times being booked online now: a press books over them, so they are blocks for who books and
 * shades for who reads. A held number has no time of its own and shows in the list only. */
function heldTimes(text: AppointmentText, day: Schemas['CalendarDay'], doctorId: string) {
  return day.holds.flatMap((h) =>
    h.doctorId === doctorId && h.endsAt !== null
      ? [
          {
            id: `${HELD}${h.doctorId}:${h.startsAt}`,
            from: wallClock(h.startsAt, day.timeZone),
            to: wallClock(h.endsAt, day.timeZone),
            title: text('heldTitle'),
            sub: text('heldUntil', { time: wallClock(h.until, day.timeZone) }),
          },
        ]
      : [],
  );
}

const stripTitle = (name: string) => name.replace(/^د\.\s*/, '');

export function doctorColumns(
  text: AppointmentText,
  day: Schemas['CalendarDay'],
  books: boolean,
): CalendarColumn[] {
  return day.doctors.map((d) => {
    const drawn = body(text, d.memberId, d, day.timeZone, (c) => typeLine(text, c));
    const held = heldTimes(text, day, d.memberId);
    return {
      id: d.memberId,
      title: d.name,
      avatarName: stripTitle(d.name),
      // Each range isolated left to right, so «09:00–13:00» is not turned round in Arabic.
      sub: d.shifts.map((s) => `⁦${s.start}–${s.end}⁩`).join('، '),
      ...drawn,
      ...(books
        ? { blocks: [...drawn.blocks, ...held.map((h) => ({ ...h, hue: 'slate' as const }))] }
        : {
            shades: [
              ...drawn.shades,
              ...held.map((h) => ({
                from: h.from,
                to: h.to,
                label: h.title,
                icon: 'clock' as const,
              })),
            ],
          }),
    };
  });
}

export function roomColumns(day: Schemas['CalendarDay']): CalendarColumn[] {
  return day.rooms.map((r) => ({
    id: r.id,
    title: r.name,
    icon:
      r.kind === 'device'
        ? ('heart-organ' as const)
        : r.kind === 'chair'
          ? ('user' as const)
          : ('house' as const),
    work: r.span ? [{ from: r.span.start, to: r.span.end }] : [],
    blocks: blocksOf(r.appointments, day.timeZone, (c) => c.doctor.name),
  }));
}

export function weekColumns(
  text: AppointmentText,
  week: Schemas['CalendarWeek'],
): CalendarColumn[] {
  return week.days.map((d) => ({
    id: d.date,
    title: weekdayWord(text, d.date),
    sub: dayMonth(d.date),
    dayNumber: String(Number(d.date.slice(8))),
    today: d.today,
    ...body(text, d.date, d, week.timeZone, (c) => typeLine(text, c)),
  }));
}

/** The whole hours to show: every band and booking of the columns (backlog A-04-06 N2). */
export function hoursOf(columns: readonly CalendarColumn[]) {
  const ranges = columns.flatMap((c) => [
    ...(c.work ?? []),
    ...(c.blocks ?? []),
    ...(c.queues ?? []),
    ...(c.shades ?? []).filter((s) => !(s.from === '00:00' && s.to === '24:00')),
  ]);
  return hoursToCover(ranges.map((r) => ({ from: r.from, to: r.to })));
}

export function monthWeeks(
  text: AppointmentText,
  month: Schemas['CalendarMonth'],
): CalendarMonthDay[][] {
  const days: CalendarMonthDay[] = month.days.map((d) => {
    const marks = [
      ...d.leave.map((l) => ({ text: text('leaveOf', { name: l.name }), kind: 'leave' as const })),
      ...(d.closure
        ? [
            {
              text: reasonWord(text, d.closure.reason) ?? text('closureTitle'),
              kind: 'closure' as const,
            },
          ]
        : []),
      ...(d.off && !d.closure ? [{ text: text('dayOff') }] : []),
    ];
    const count =
      d.appointmentCount > 0 ? text('monthCount', { count: d.appointmentCount }) : undefined;
    return {
      date: d.date,
      label: String(Number(d.date.slice(8))),
      ...(count === undefined ? {} : { count }),
      marks,
      ...(d.queueFill && d.queueFill.capacity > 0
        ? { fill: d.queueFill.taken / d.queueFill.capacity }
        : {}),
      outside: !d.inMonth,
      today: d.today,
      off: d.off,
      closed: d.closure !== null,
      ariaLabel: joined(String(Number(d.date.slice(8))), count ?? '', ...marks.map((m) => m.text)),
    };
  });
  const weeks: CalendarMonthDay[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return weeks;
}
