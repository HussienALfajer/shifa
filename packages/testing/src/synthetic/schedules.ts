// Working hours and exceptions for a synthetic dataset (spec A-04 criteria 4, 6; slice A-04-03).
// Derived from the dataset's practitioner roles without drawing from its random streams, so a
// dataset's values and golden hash are unchanged. Every doctor gets a week with both modes
// (slot mornings, queue evenings on Monday and Wednesday); a doctor's second role in the same
// clinic gets afternoons only, so their branches never overlap on a weekday. The first doctor of
// each clinic has a leave and an extra shift, and each clinic's first branch a holiday closure.
// Weekdays are 0 Saturday … 6 Friday (OD-61); times wall-clock `HH:mm`; dates ISO.
import type { SyntheticDataset } from './dataset/index.ts';

export interface SyntheticWeeklyShift {
  readonly weekday: number;
  readonly start: string;
  readonly end: string;
  readonly mode: 'slot' | 'queue';
  readonly capacity: number | null;
}

export interface SyntheticSchedule {
  readonly tenantId: string;
  readonly practitionerRoleId: string;
  readonly practitionerId: string;
  readonly branchId: string;
  readonly stepMinutes: number;
  readonly overbookLimit: number;
  readonly effectiveFrom: string;
  readonly shifts: readonly SyntheticWeeklyShift[];
}

export interface SyntheticScheduleException {
  readonly tenantId: string;
  readonly kind: 'leave' | 'extra' | 'closure';
  readonly practitionerId: string | null;
  readonly branchId: string | null;
  readonly from: string;
  readonly to: string;
  readonly startTime: string | null;
  readonly endTime: string | null;
  readonly mode: 'slot' | 'queue' | null;
  readonly capacity: number | null;
  readonly reasonKey: string | null;
}

export interface SyntheticHours {
  readonly schedules: readonly SyntheticSchedule[];
  readonly exceptions: readonly SyntheticScheduleException[];
}

const DAY_MS = 86_400_000;

function plusDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

const slot = (weekday: number, start: string, end: string): SyntheticWeeklyShift => ({
  weekday,
  start,
  end,
  mode: 'slot',
  capacity: null,
});

/** Saturday to Thursday mornings by time; Monday and Wednesday evenings by number (30). */
const FIRST_BRANCH_WEEK: readonly SyntheticWeeklyShift[] = [
  ...[0, 1, 2, 3, 4, 5].map((d) => slot(d, '09:00', '13:00')),
  { weekday: 2, start: '17:00', end: '21:00', mode: 'queue', capacity: 30 },
  { weekday: 4, start: '17:00', end: '21:00', mode: 'queue', capacity: 30 },
];

/** A second branch of the same clinic: Sunday and Tuesday afternoons. */
const OTHER_BRANCH_WEEK: readonly SyntheticWeeklyShift[] = [
  slot(1, '14:00', '16:00'),
  slot(3, '14:00', '16:00'),
];

/**
 * The hours of every practitioner role of `dataset`, in effect from `today`, and a leave, an
 * extra shift and a closure in the weeks after it.
 */
export function syntheticHours(dataset: SyntheticDataset, today: string): SyntheticHours {
  const seen = new Set<string>();
  const schedules = dataset.practitionerRoles.map((role, index): SyntheticSchedule => {
    const key = `${role.tenantId}:${role.practitionerId}`;
    const second = seen.has(key);
    seen.add(key);
    return {
      tenantId: role.tenantId,
      practitionerRoleId: role.id,
      practitionerId: role.practitionerId,
      branchId: role.branchId,
      stepMinutes: [15, 20, 10][index % 3] ?? 15,
      overbookLimit: 2,
      effectiveFrom: today,
      shifts: second ? OTHER_BRANCH_WEEK : FIRST_BRANCH_WEEK,
    };
  });
  const exceptions: SyntheticScheduleException[] = [];
  for (const tenant of dataset.tenants) {
    const first = schedules.find((s) => s.tenantId === tenant.id);
    const home = dataset.branches.find((b) => b.tenantId === tenant.id);
    const none = { startTime: null, endTime: null, mode: null, capacity: null };
    if (first) {
      exceptions.push({
        ...none,
        tenantId: tenant.id,
        kind: 'leave',
        practitionerId: first.practitionerId,
        branchId: null,
        from: plusDays(today, 8),
        to: plusDays(today, 9),
        reasonKey: 'conference',
      });
      exceptions.push({
        tenantId: tenant.id,
        kind: 'extra',
        practitionerId: first.practitionerId,
        branchId: first.branchId,
        from: plusDays(today, 3),
        to: plusDays(today, 3),
        // After every weekly shift, whatever weekday it falls on.
        startTime: '21:00',
        endTime: '23:00',
        mode: 'queue',
        capacity: 15,
        reasonKey: null,
      });
    }
    if (home) {
      exceptions.push({
        ...none,
        tenantId: tenant.id,
        kind: 'closure',
        practitionerId: null,
        branchId: home.id,
        from: plusDays(today, 14),
        to: plusDays(today, 14),
        reasonKey: 'holiday',
      });
    }
  }
  return { schedules, exceptions };
}
