// A week of appointments for a synthetic dataset (spec A-04 "the generator produces schedules and
// a week of appointments"; slice A-04-04). Derived from `syntheticHours` without drawing from the
// dataset's random streams, so the golden hash is unchanged. From the day after `today`, for seven
// days: in each slot shift every other start of a 20-minute type with a 5-minute buffer (so no
// two of one doctor overlap, the exclusion constraints' rule), and in each queue shift its first
// ten numbers; no booking on a date the doctor's leave or the branch's closure covers. Charts of
// the clinic are taken in turn. Times are wall-clock `HH:mm` of the branch; dates ISO.
import type { SyntheticDataset } from './dataset/index.ts';
import type { SyntheticHours, SyntheticSchedule } from './schedules.ts';

export interface SyntheticAppointment {
  readonly tenantId: string;
  readonly practitionerId: string;
  readonly branchId: string;
  readonly chartId: string;
  readonly date: string;
  /** A slot's start; null for a queue number. */
  readonly start: string | null;
  /** The queue shift's start and the number; null for a slot. */
  readonly queueShiftStart: string | null;
  readonly queueNumber: number | null;
  readonly durationMinutes: number;
  readonly bufferMinutes: number;
  readonly source: 'phone' | 'in_person';
}

const DAY_MS = 86_400_000;
const DURATION = 20;
const BUFFER = 5;
const QUEUE_NUMBERS = 10;

const plusDays = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
/** 0 Saturday … 6 Friday (OD-61). */
const weekdayOf = (date: string): number => (new Date(`${date}T00:00:00Z`).getUTCDay() + 1) % 7;
const minutes = (t: string): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const clock = (m: number): string =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

function blocked(hours: SyntheticHours, schedule: SyntheticSchedule, date: string): boolean {
  return hours.exceptions.some(
    (e) =>
      e.tenantId === schedule.tenantId &&
      e.from <= date &&
      date <= e.to &&
      ((e.kind === 'leave' && e.practitionerId === schedule.practitionerId) ||
        (e.kind === 'closure' && e.branchId === schedule.branchId)),
  );
}

/** The bookings of the seven days after `today`, by clinic, doctor, date and time. */
export function syntheticAppointments(
  dataset: SyntheticDataset,
  hours: SyntheticHours,
  today: string,
): SyntheticAppointment[] {
  const out: SyntheticAppointment[] = [];
  const turn = new Map<string, number>();
  const chartOf = (tenantId: string): string | null => {
    const charts = dataset.charts.filter((c) => c.tenantId === tenantId);
    if (charts.length === 0) return null;
    const n = turn.get(tenantId) ?? 0;
    turn.set(tenantId, n + 1);
    return charts[n % charts.length]?.id ?? null;
  };
  for (const schedule of hours.schedules) {
    for (let day = 1; day <= 7; day += 1) {
      const date = plusDays(today, day);
      if (blocked(hours, schedule, date)) continue;
      const base = {
        tenantId: schedule.tenantId,
        practitionerId: schedule.practitionerId,
        branchId: schedule.branchId,
        date,
        durationMinutes: DURATION,
        bufferMinutes: BUFFER,
      };
      for (const shift of schedule.shifts.filter((s) => s.weekday === weekdayOf(date))) {
        const from = minutes(shift.start);
        const to = minutes(shift.end);
        if (shift.mode === 'slot') {
          const step = schedule.stepMinutes;
          // Every other start, and each later than the previous one's end + buffer.
          let free = from;
          for (let t = from; t + DURATION + BUFFER <= to; t += step) {
            if (t < free || ((t - from) / step) % 2 === 1) continue;
            const chartId = chartOf(schedule.tenantId);
            if (!chartId) continue;
            out.push({
              ...base,
              chartId,
              start: clock(t),
              queueShiftStart: null,
              queueNumber: null,
              source: out.length % 3 === 0 ? 'in_person' : 'phone',
            });
            free = t + DURATION + BUFFER;
          }
        } else {
          const count = Math.min(QUEUE_NUMBERS, shift.capacity ?? 0);
          for (let n = 1; n <= count; n += 1) {
            const chartId = chartOf(schedule.tenantId);
            if (!chartId) continue;
            out.push({
              ...base,
              chartId,
              start: null,
              queueShiftStart: shift.start,
              queueNumber: n,
              source: 'phone',
            });
          }
        }
      }
    }
  }
  return out;
}
