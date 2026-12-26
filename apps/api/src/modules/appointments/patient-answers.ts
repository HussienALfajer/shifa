// What a patient's answers to a reminder leave on their appointment (spec A-09 criteria 17, 55;
// slice A-09-04): «تأكيد» confirms it as the patient, without a member (messaging's
// PATIENT_ANSWERS_PORT; messaging cannot import this module), the marks of its card, and the lines
// of the replies in its history. What the patient wrote is kept nowhere.
import { Inject, Injectable } from '@nestjs/common';
import type { AppointmentHistoryEntry, AppointmentReply, ConfirmedVia } from '@shifa/contracts';
import { appointment, appointmentEvent, auditEvent, type Tx } from '@shifa/db';
import { and, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { memberNames, type PatientAnswersPort, repliesOf, replyMarks } from '../messaging/index.ts';
import type { AppointmentRow } from './appointment-store.ts';
import { TODAY_CHANGES_PORT, type TodayChangesPort } from './today-port.ts';

/** In a history row's data when the patient, and no member, made the change. */
export const BY_PATIENT = { actor: 'patient' } as const;

export const isByPatient = (row: { by: string | null; data: Record<string, unknown> }): boolean =>
  row.by === null && row.data['actor'] === BY_PATIENT.actor;

@Injectable()
export class PatientAnswers implements PatientAnswersPort {
  constructor(@Inject(TODAY_CHANGES_PORT) private readonly today: TodayChangesPort) {}

  /** The caller holds the row and saw it booked and ahead. */
  async confirm(tx: Tx, of: { tenantId: string; appointmentId: string; requestId: string }) {
    const { tenantId, appointmentId } = of;
    const [before] = await tx.select().from(appointment).where(eq(appointment.id, appointmentId));
    const [row] = await tx
      .update(appointment)
      .set({
        status: 'confirmed',
        confirmedChannel: 'whatsapp',
        // `updated_by` stays the last member; the history says who confirmed.
        updatedAt: sql`greatest(now(), ${appointment.updatedAt} + interval '1 millisecond')`,
      })
      .where(and(eq(appointment.id, appointmentId), eq(appointment.status, 'booked')))
      .returning();
    if (!before || !row) throw new Error('appointment not confirmed');
    const data = { channel: 'whatsapp', ...BY_PATIENT };
    await tx
      .insert(appointmentEvent)
      .values({ tenantId, appointmentId, kind: 'confirmed', at: row.updatedAt, by: null, data });
    await tx.insert(auditEvent).values({
      tenantId,
      actorId: null,
      targetId: appointmentId,
      event: 'appointment.confirmed',
      requestId: of.requestId,
      data,
    });
    return (scope: RequestScope) => this.today.changed(scope, [before, row]);
  }

  async confirmedAfter(tx: Tx, appointmentId: string, at: Date): Promise<boolean> {
    const [found] = await tx
      .select({ id: appointmentEvent.id })
      .from(appointmentEvent)
      .where(
        and(
          eq(appointmentEvent.appointmentId, appointmentId),
          eq(appointmentEvent.kind, 'confirmed'),
          gt(appointmentEvent.at, at),
        ),
      )
      .limit(1);
    return found !== undefined;
  }
}

export interface PatientMarks {
  reply: AppointmentReply | null;
  confirmedVia: ConfirmedVia | null;
}

/** The answer that waits, and how this time was confirmed, of each appointment. */
export async function patientMarks(
  tx: Tx,
  rows: readonly AppointmentRow[],
): Promise<(row: AppointmentRow) => PatientMarks> {
  const ids = rows.map((r) => r.id);
  const replies = await replyMarks(tx, ids);
  const maybe = rows.filter((r) => r.status !== 'cancelled' && r.confirmedChannel === 'whatsapp');
  const last =
    maybe.length === 0
      ? []
      : await tx
          .selectDistinctOn([appointmentEvent.appointmentId], {
            id: appointmentEvent.appointmentId,
            by: appointmentEvent.by,
            data: appointmentEvent.data,
          })
          .from(appointmentEvent)
          .where(
            and(
              inArray(
                appointmentEvent.appointmentId,
                maybe.map((r) => r.id),
              ),
              eq(appointmentEvent.kind, 'confirmed'),
            ),
          )
          .orderBy(appointmentEvent.appointmentId, desc(appointmentEvent.at));
  const byPatient = new Set(last.filter(isByPatient).map((e) => e.id));
  const via = ({ id, confirmedChannel }: AppointmentRow): ConfirmedVia | null =>
    // In the app only the patient confirms.
    byPatient.has(id) || confirmedChannel === 'app' ? 'patient' : confirmedChannel;
  return (row) => ({
    reply: replies.get(row.id) ?? null,
    confirmedVia: row.status === 'cancelled' ? null : via(row),
  });
}

type Line = Pick<AppointmentHistoryEntry, 'at' | 'action' | 'actorKind' | 'actorName'>;

/** The replies as lines of the history: asked to cancel, kept by a member, an unclear answer. */
export async function replyLines(tx: Tx, appointmentId: string): Promise<Line[]> {
  const rows = (await repliesOf(tx, appointmentId)).filter((r) => r.kind !== 'late');
  const names = await memberNames(
    tx,
    rows.map((r) => r.handledBy),
  );
  return rows.flatMap((r) => {
    const said: Line = {
      at: r.at.toISOString(),
      action: r.kind === 'cancel_request' ? 'cancel_requested' : 'unclear_reply',
      actorKind: 'patient',
      actorName: null,
    };
    if (r.outcome !== 'kept' || r.handledAt === null) return [said];
    const kept: Line = {
      at: r.handledAt.toISOString(),
      action: 'request_kept',
      actorKind: 'member',
      actorName: names.get(r.handledBy ?? '') ?? null,
    };
    return [said, kept];
  });
}
