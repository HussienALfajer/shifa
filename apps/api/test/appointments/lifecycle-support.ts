// Helpers for the A-04-05 lifecycle tests: the detail read and the confirm, cancel and reschedule
// writes, the detail's shape, and the clinic's lifecycle audit rows read as the superuser.
import { appointment, auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { get, post } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';
import type { CardBody } from './support.ts';

export interface HistoryBody {
  at: string;
  actorName: string | null;
  action: 'created' | 'overbooked' | 'rescheduled' | 'confirmed' | 'cancelled' | 'moved_chart';
  from: string | null;
  fromQueueNumber: number | null;
  queueNumber: number | null;
  reason: string | null;
  channel: 'phone' | 'whatsapp' | 'in_person' | null;
}

export interface DetailBody extends Omit<CardBody, 'patient'> {
  patient: {
    id: string;
    displayName: string;
    fileNumber: number;
    sex: 'male' | 'female';
    birthDate: string;
    contactPhone: string;
  };
  note: string | null;
  cancelReason: 'patient_request' | 'clinic' | 'doctor_leave' | 'other' | null;
  cancelledByName: string | null;
  cancelledAt: string | null;
  history: HistoryBody[];
  allowed: { confirm: boolean; reschedule: boolean; cancel: boolean };
  clinicPhone: string | null;
}

export const detailOf = (app: TestApp, cookie: string, id: string) =>
  get(app, `/appointments/${id}`, cookie);

export async function detail(app: TestApp, cookie: string, id: string): Promise<DetailBody> {
  const res = await detailOf(app, cookie, id);
  if (res.statusCode !== 200) throw new Error(`detail: ${String(res.statusCode)} ${res.body}`);
  return res.json<DetailBody>();
}

export const confirm = (
  app: TestApp,
  cookie: string,
  id: string,
  body: { channel: string; expectedUpdatedAt: string },
): Promise<LightMyRequestResponse> => post(app, `/appointments/${id}/confirm`, body, cookie);

export const cancel = (
  app: TestApp,
  cookie: string,
  id: string,
  body: { reason: string; expectedUpdatedAt: string },
): Promise<LightMyRequestResponse> => post(app, `/appointments/${id}/cancel`, body, cookie);

export interface RescheduleInput {
  doctorId: string;
  typeId: string;
  start?: string | null;
  queue?: { date: string; shiftId: string } | null;
  roomId?: string | null;
  overbook?: boolean;
  expectedUpdatedAt: string;
}

export const reschedule = (
  app: TestApp,
  cookie: string,
  id: string,
  input: RescheduleInput,
): Promise<LightMyRequestResponse> =>
  post(
    app,
    `/appointments/${id}/reschedule`,
    { start: null, queue: null, roomId: null, overbook: false, ...input },
    cookie,
  );

/** The answer of a write that must succeed (200). */
export function ok(res: LightMyRequestResponse): DetailBody {
  if (res.statusCode !== 200) throw new Error(`write: ${String(res.statusCode)} ${res.body}`);
  return res.json<DetailBody>();
}

/**
 * Moves an appointment's time three days back as the superuser (`updatedAt` untouched), so its
 * time has passed without moving the clock (which would end the sessions).
 */
export async function intoThePast(tenantId: string, id: string): Promise<void> {
  const back = sql`interval '3 days'`;
  await superuserDb(workerDatabaseName())
    .update(appointment)
    .set({
      startsAt: sql`${appointment.startsAt} - ${back}`,
      endsAt: sql`${appointment.endsAt} - ${back}`,
      bufferUntil: sql`${appointment.bufferUntil} - ${back}`,
    })
    .where(and(eq(appointment.tenantId, tenantId), eq(appointment.id, id)));
}

const LIFECYCLE = [
  'appointment.rescheduled',
  'appointment.confirmed',
  'appointment.cancelled',
] as const;

/** The clinic's lifecycle audit rows of one appointment, oldest first. */
export function lifecycleAudit(tenantId: string, id: string) {
  return superuserDb(workerDatabaseName())
    .select()
    .from(auditEvent)
    .where(
      and(
        eq(auditEvent.tenantId, tenantId),
        eq(auditEvent.targetId, id),
        inArray(auditEvent.event, [...LIFECYCLE]),
      ),
    )
    .orderBy(asc(auditEvent.at));
}
