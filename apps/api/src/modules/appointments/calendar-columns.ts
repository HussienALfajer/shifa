// A calendar column (spec A-04 criteria 18, 37; slice A-04-05 part 3): what one doctor's day draws,
// from the facts loaded once for the view. Working bands are the resolved shifts (leave and
// closures already cut out) in the branch's wall clock; hatched bands are the closures and the
// doctor's leave meeting the date; slot appointments not cancelled by start; each queue shift with
// its numbers in order (cancelled ones left out, never reused) and its places taken.
import type { CalendarCard } from '@shifa/contracts';
import { timeOf } from '@shifa/contracts';
import type { DoctorMovingFacts, ResolvedShift } from '../scheduling/index.ts';
import type { AppointmentRow } from './appointment-store.ts';
import { waitingApproval } from './approval.ts';

export interface Column {
  shifts: {
    start: string;
    end: string;
    mode: 'slot' | 'queue';
    stepMinutes: number | null;
    capacity: number | null;
    source: 'week' | 'extra';
  }[];
  blocked: { start: string; end: string; kind: 'leave' | 'closure'; reason: string | null }[];
  appointments: CalendarCard[];
  queues: {
    start: string;
    end: string;
    capacity: number;
    taken: number;
    numbers: {
      number: number;
      appointmentId: string;
      patientName: string;
      overbooked: boolean;
      expectedAt: string;
      /** A-05-14: the arrival column's facts, from the number's card. */
      status: CalendarCard['status'];
      source: CalendarCard['source'];
      arrivedAt: string | null;
      /** A-11a-04: waits for the clinic. */
      approval: CalendarCard['approval'];
      similar?: true;
    }[];
  }[];
}

/** `HH:mm`, or `24:00` for the day's end. */
export const bandTime = (minute: number): string => (minute >= 1440 ? '24:00' : timeOf(minute));

const covers = (e: { dateFrom: string; dateTo: string }, date: string) =>
  e.dateFrom <= date && date <= e.dateTo;

/** The rows of one date in the branch's zone (`dateOf`), by start then number. */
export interface DayRows {
  slots: AppointmentRow[];
  queued: AppointmentRow[];
}

export function shiftView(s: ResolvedShift): Column['shifts'][number] {
  return {
    start: timeOf(s.startMinute),
    end: bandTime(s.endMinute),
    mode: s.mode,
    stepMinutes: s.mode === 'slot' ? (s.stepMinutes ?? 15) : null,
    capacity: s.mode === 'queue' ? (s.capacity ?? 0) : null,
    source: s.source,
  };
}

/** One doctor's column on `date`. `cards` by appointment id. */
export function columnOf(
  date: string,
  facts: DoctorMovingFacts,
  rows: DayRows,
  cards: ReadonlyMap<string, CalendarCard>,
): Column {
  const shifts = facts.shifts.filter((s) => s.date === date);
  const blocked: Column['blocked'] = [
    ...facts.closures
      .filter((e) => covers(e, date))
      .map((e) => ({
        start: '00:00',
        end: '24:00',
        kind: 'closure' as const,
        reason: e.reasonText ?? e.reasonKey,
      })),
    ...facts.leaves
      .filter((e) => covers(e, date))
      .map((e) => ({
        start: e.startMinute === null ? '00:00' : timeOf(e.startMinute),
        end: e.endMinute === null ? '24:00' : bandTime(e.endMinute),
        kind: 'leave' as const,
        reason: null,
      })),
  ];
  const appointments = rows.slots.flatMap((r) => {
    const card = cards.get(r.id);
    return card ? [card] : [];
  });
  const queues = shifts
    .filter((s) => s.mode === 'queue')
    .map((s) => {
      const own = rows.queued
        .filter((r) => r.queueShiftStart === s.startMinute)
        .sort((a, b) => (a.queueNumber ?? 0) - (b.queueNumber ?? 0));
      return {
        start: timeOf(s.startMinute),
        end: bandTime(s.endMinute),
        capacity: s.capacity ?? 0,
        taken: own.filter((r) => !r.overbooked).length,
        numbers: own.map((r) => {
          const card = cards.get(r.id);
          return {
            number: r.queueNumber ?? 0,
            appointmentId: r.id,
            patientName: card?.patient.displayName ?? '',
            overbooked: r.overbooked,
            expectedAt: (r.queueExpectedAt ?? r.startsAt).toISOString(),
            status: r.status,
            source: r.source,
            arrivedAt: card?.queue?.arrivedAt ?? null,
            approval: waitingApproval(r),
            ...(card?.similar === true ? { similar: true as const } : {}),
          };
        }),
      };
    });
  return { shifts: shifts.map(shiftView), blocked, appointments, queues };
}
