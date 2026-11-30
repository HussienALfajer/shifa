// Helpers for the A-04-03 tests: a doctor's week per branch (`/scheduling/schedules`), the
// branch's doctors for booking (`/scheduling/doctors`) and the clinic's `schedule.*` audit rows.
import { auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq, like } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { DEFAULT_TIME_ZONE, todayIn } from '../../src/modules/scheduling/index.ts';
import { del } from '../entitlements/support.ts';
import type { TestApp } from '../support.ts';
import { get, put } from './support.ts';

export { del };

export interface ShiftBody {
  weekday: number;
  start: string;
  end: string;
  mode: 'slot' | 'queue';
  capacity: number | null;
}

export interface WeekBody {
  effectiveFrom: string;
  effectiveUntil: string | null;
  shifts: ShiftBody[];
}

export interface ScheduleBody {
  memberId: string;
  branchId: string;
  timeZone: string;
  stepMinutes: number;
  overbookLimit: number;
  current: WeekBody | null;
  pending: WeekBody | null;
  temporary: WeekBody | null;
  otherBranches: {
    branchId: string;
    branchName: string;
    shifts: { weekday: number; start: string; end: string }[];
  }[];
  updatedAt: string | null;
}

export interface DoctorRowBody {
  memberId: string;
  name: string;
  status: 'set' | 'unset' | 'scheduled';
  days: number;
  weeklyMinutes: number;
  pendingFrom: string | null;
}

/** A slot shift (`capacity` null). */
export const slot = (weekday: number, start: string, end: string): ShiftBody => ({
  weekday,
  start,
  end,
  mode: 'slot',
  capacity: null,
});

/** A queue shift with its capacity. */
export const queue = (weekday: number, start: string, end: string, capacity = 30): ShiftBody => ({
  weekday,
  start,
  end,
  mode: 'queue',
  capacity,
});

/** Today in the default branch zone (every test branch keeps `Asia/Damascus`). */
export const today = (clock: { now(): Date }): string => todayIn(DEFAULT_TIME_ZONE, clock);

export interface WeekInput {
  branchId: string;
  shifts: ShiftBody[];
  stepMinutes?: number;
  overbookLimit?: number;
  effectiveFrom?: string;
  effectiveUntil?: string | null;
  expectedUpdatedAt?: string | null;
}

export function weekBody(input: WeekInput): Record<string, unknown> {
  return {
    stepMinutes: 15,
    overbookLimit: 2,
    effectiveUntil: null,
    expectedUpdatedAt: null,
    ...input,
  };
}

export function putWeek(
  app: TestApp,
  cookie: string,
  memberId: string,
  input: WeekInput,
): Promise<LightMyRequestResponse> {
  return put(app, `/scheduling/schedules/${memberId}`, weekBody(input), cookie);
}

/** Saves a week and returns the answer (throws on anything but 200). */
export async function setWeek(
  app: TestApp,
  cookie: string,
  memberId: string,
  input: WeekInput,
): Promise<ScheduleBody> {
  const res = await putWeek(app, cookie, memberId, input);
  if (res.statusCode !== 200) throw new Error(`week: ${String(res.statusCode)} ${res.body}`);
  return res.json<ScheduleBody>();
}

export function getWeek(
  app: TestApp,
  cookie: string,
  memberId: string,
  branchId: string,
): Promise<LightMyRequestResponse> {
  return get(app, `/scheduling/schedules/${memberId}?branchId=${branchId}`, cookie);
}

export async function readWeek(
  app: TestApp,
  cookie: string,
  memberId: string,
  branchId: string,
): Promise<ScheduleBody> {
  const res = await getWeek(app, cookie, memberId, branchId);
  if (res.statusCode !== 200) throw new Error(`schedule: ${String(res.statusCode)} ${res.body}`);
  return res.json<ScheduleBody>();
}

export async function listDoctors(
  app: TestApp,
  cookie: string,
  branchId: string,
): Promise<{ timeZone: string; doctors: DoctorRowBody[] }> {
  const res = await get(app, `/scheduling/schedules?branchId=${branchId}`, cookie);
  if (res.statusCode !== 200) throw new Error(`schedules: ${String(res.statusCode)} ${res.body}`);
  return res.json<{ timeZone: string; doctors: DoctorRowBody[] }>();
}

/** The clinic's `schedule.*` audit rows, oldest first. */
export function scheduleAudit(tenantId: string) {
  return superuserDb(workerDatabaseName())
    .select()
    .from(auditEvent)
    .where(and(eq(auditEvent.tenantId, tenantId), like(auditEvent.event, 'schedule.%')))
    .orderBy(asc(auditEvent.at), asc(auditEvent.id));
}
