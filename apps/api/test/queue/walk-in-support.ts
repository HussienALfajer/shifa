// Helpers for the A-05-03 walk-in tests: the walk-in routes, a walk-in's body for a chart or a new
// one (A-03's synthetic registration), and a doctor whose queue shift has a small capacity.
import { randomUUID } from 'node:crypto';
import { AddWalkInResult, QueueWalkInOptions } from '@shifa/contracts';
import { patient } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { EVERY_DAY, workEveryDay } from '../appointments/support.ts';
import { chartInput } from '../patients/support.ts';
import { setWeek, slot } from '../scheduling/schedule-support.ts';
import { command, type DayWorld, get, type Member, post } from './support.ts';

export const walkInOf = (w: DayWorld, cookie: string, body: Record<string, unknown>) =>
  post(w.world.app, '/queue/walk-ins', body, cookie);

/** A walk-in's body for `doctorId`: `patientId` of a chart, or a new chart when omitted. */
export function walkInBody(
  w: DayWorld,
  doctorId: string,
  chart: { patientId: string } | { newPatient: Record<string, unknown> } = {
    newPatient: chartInput(w.world.phone()),
  },
  extra: Record<string, unknown> = {},
) {
  return command(w.clock, {
    branchId: w.clinic.branchId,
    doctorMemberId: doctorId,
    typeId: w.typeId,
    ...chart,
    ...extra,
  });
}

/** The answer of a walk-in that must succeed (201), checked against its contract. */
export function added(res: LightMyRequestResponse) {
  if (res.statusCode !== 201) throw new Error(`walk-in: ${String(res.statusCode)} ${res.body}`);
  return AddWalkInResult.parse(res.json());
}

export async function walkInOptions(w: DayWorld, cookie = w.desk.cookie) {
  const res = await get(
    w.world.app,
    `/queue/walk-in-options?branchId=${w.clinic.branchId}`,
    cookie,
  );
  if (res.statusCode !== 200) throw new Error(`options: ${String(res.statusCode)} ${res.body}`);
  return QueueWalkInOptions.parse(res.json());
}

/** A doctor working every day, slots 09:00–13:00 and a queue 17:00–21:00 of `capacity`. */
export async function smallQueueDoctor(w: DayWorld, capacity: number): Promise<Member> {
  const d = await w.member('doctor');
  await workEveryDay(w.world, w.owner, d.membershipId, w.clinic.branchId, {
    capacity,
    stepMinutes: 10,
  });
  return d;
}

/** A doctor working mornings only: slots 09:00–13:00 every day. */
export async function morningDoctor(w: DayWorld): Promise<Member> {
  const d = await w.member('doctor');
  await setWeek(w.world.app, w.owner, d.membershipId, {
    branchId: w.clinic.branchId,
    stepMinutes: 10,
    overbookLimit: 2,
    shifts: EVERY_DAY.map((day) => slot(day, '09:00', '13:00')),
  });
  return d;
}

/** A chart by id, read as the superuser (undefined when none). */
export async function chartRow(id: string) {
  const [row] = await superuserDb(workerDatabaseName())
    .select({ id: patient.id })
    .from(patient)
    .where(eq(patient.id, id));
  return row;
}

export const anyId = () => randomUUID();
