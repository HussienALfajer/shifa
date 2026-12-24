// Whose appointment a patient's answer is of, and what it does (spec A-09 criteria 17, 18; OD-266;
// slice A-09-04), in the webhook's transaction. «تأكيد» confirms by itself; «إلغاء» only asks a
// person; anything unsure changes nothing and goes to a person. An answer that quotes one of our
// messages is of that appointment. Another is of the phone's reminders without an answer: applied
// when there is exactly one, unclear on each when there are several (a family's phone). After the
// time, or once it was moved or cancelled, it is late. The text is used here and forgotten.
import {
  appointment,
  type MessageEventKey,
  message,
  messageAttempt,
  messageReply,
  patient,
  type Tx,
} from '@shifa/db';
import { and, asc, desc, eq, exists, gt, inArray, isNull, or } from 'drizzle-orm';
import type { RequestScope } from '../../../access/index.ts';
import { expectedAt } from '../engine/appointments.ts';
import { doneByHand, type MessageRow } from '../engine/ledger.ts';
import type { PatientAnswersPort } from '../engine/ports.ts';
import type { Answer } from '../keywords.ts';
import { closeReplies, openReply } from './reply-store.ts';

const DAY = 86_400_000;
/** A reminder may be answered so long after its appointment and still be told of as late. */
const LATE_DAYS = 3;
/** An answer that fits several appointments marks at most so many. */
const MOST = 5;
const REMINDERS: readonly MessageEventKey[] = ['reminder', 'reminder_soon'];

type Appointment = typeof appointment.$inferSelect;

export interface PatientAnswer {
  tenantId: string;
  phoneE164: string;
  /** Null for a plain message that is neither word. */
  answer: Answer | null;
  /** The key of the message it quotes. */
  quoted: string | null;
  sentAt: Date;
  now: Date;
  requestId: string;
  answers: PatientAnswersPort;
}

/** An appointment with the reminder it was reminded by; null without one. */
interface Asked {
  row: Appointment;
  reminder: MessageRow | null;
  /** The cancel request that waits, or null. */
  requestedAt: Date | null;
}

type After = ((scope: RequestScope) => Promise<void>) | null;

const waits = (row: Appointment): boolean => row.status === 'booked' || row.status === 'confirmed';
const isAhead = (row: Appointment, now: Date): boolean => waits(row) && expectedAt(row) > now;

/** Whether the message still speaks of the appointment as it is. */
const speaksOf = (m: MessageRow, row: Appointment): boolean =>
  m.subjectAt?.getTime() === row.startsAt.getTime() && m.queueNumber === row.queueNumber;

/** Acts on the answer; what must follow the commit, or null. */
export async function patientAnswered(tx: Tx, of: PatientAnswer): Promise<After> {
  const quoted = of.quoted === null ? null : await quotedMessage(tx, of.quoted, of.phoneE164);
  if (quoted !== null) return ofQuoted(tx, of, quoted);
  return ofPhone(tx, of);
}

async function quotedMessage(tx: Tx, key: string, phone: string): Promise<MessageRow | null> {
  const [found] = await tx
    .select({ row: message })
    .from(messageAttempt)
    .innerJoin(message, eq(message.id, messageAttempt.messageId))
    .where(and(eq(messageAttempt.messageKey, key), eq(messageAttempt.phoneE164, phone)));
  return found?.row ?? null;
}

async function ofQuoted(tx: Tx, of: PatientAnswer, quoted: MessageRow): Promise<After> {
  if (quoted.appointmentId === null) return null;
  const row = await locked(tx, quoted.appointmentId);
  if (row === null) return null;
  const isReminder = REMINDERS.includes(quoted.event);
  if (!speaksOf(quoted, row) || !isAhead(row, of.now)) {
    if (of.answer !== null) await late(tx, of, row, quoted);
    return null;
  }
  const asked = { row, reminder: quoted, requestedAt: null };
  if (of.answer === 'cancel') return ask(tx, of, asked);
  if (!isReminder) {
    if (of.answer === 'confirm') await unclear(tx, of, asked);
    return null;
  }
  return of.answer === 'confirm' ? confirm(tx, of, asked) : unclearOnce(tx, of, asked);
}

async function ofPhone(tx: Tx, of: PatientAnswer): Promise<After> {
  const reminded = await remindedOf(tx, of);
  const live = reminded.filter((a) => isAhead(a.row, of.now) && speaks(a));
  const waiting = live.filter((a) => a.row.status === 'booked' && a.requestedAt === null);
  if (of.answer === null) {
    const [only] = waiting;
    return only !== undefined && waiting.length === 1 ? unclearOnce(tx, of, only) : null;
  }
  // Without a reminder that waits: the patient changed their mind about one they answered.
  const mind =
    of.answer === 'confirm'
      ? live.filter((a) => a.requestedAt !== null)
      : live.filter((a) => a.row.status === 'confirmed' && a.requestedAt === null);
  const fits = waiting.length > 0 ? waiting : mind;
  const [only] = fits;
  if (only !== undefined) {
    if (fits.length === 1) return apply(tx, of, only);
    for (const one of fits.slice(0, MOST)) await unclear(tx, of, one);
    return null;
  }
  // They said so already.
  if (live.length > 0) return null;
  const last = reminded.at(-1);
  if (last) {
    const row = await locked(tx, last.row.id);
    if (row) await late(tx, of, row, last.reminder);
    return null;
  }
  // Nobody reminded them: a person asks what they meant.
  for (const row of await upcoming(tx, of)) {
    await unclear(tx, of, { row, reminder: null, requestedAt: null });
  }
  return null;
}

const speaks = (a: Asked): boolean => a.reminder !== null && speaksOf(a.reminder, a.row);

/** The appointments the phone was reminded of, by their times; each with its newest reminder. */
async function remindedOf(tx: Tx, of: PatientAnswer): Promise<Asked[]> {
  const since = new Date(of.now.getTime() - LATE_DAYS * DAY);
  const sentTo = tx
    .select({ id: messageAttempt.id })
    .from(messageAttempt)
    .where(
      and(eq(messageAttempt.messageId, message.id), eq(messageAttempt.phoneE164, of.phoneE164)),
    );
  const rows = await tx
    .select({ reminder: message, row: appointment })
    .from(message)
    .innerJoin(appointment, eq(appointment.id, message.appointmentId))
    .innerJoin(patient, eq(patient.id, message.patientId))
    .where(
      and(
        inArray(message.event, [...REMINDERS]),
        or(inArray(message.state, ['sent', 'delivered', 'read', 'maybe']), doneByHand(tx)),
        gt(message.endsAt, since),
        or(eq(patient.contactPhone, of.phoneE164), exists(sentTo)),
      ),
    )
    .orderBy(asc(message.endsAt), asc(message.dueAt));
  const requests = await tx
    .select({ id: messageReply.appointmentId, at: messageReply.at })
    .from(messageReply)
    .where(
      and(
        inArray(
          messageReply.appointmentId,
          rows.map((r) => r.row.id),
        ),
        eq(messageReply.kind, 'cancel_request'),
        isNull(messageReply.outcome),
      ),
    );
  const requestedAt = new Map(requests.map((r) => [r.id, r.at]));
  // Of a moved appointment, a reminder of its time now comes before one of the old time.
  const byId = new Map<string, Asked>();
  for (const { reminder, row } of rows) {
    const known = byId.get(row.id);
    if (known && speaks(known) && !speaksOf(reminder, row)) continue;
    byId.delete(row.id);
    byId.set(row.id, { row, reminder, requestedAt: requestedAt.get(row.id) ?? null });
  }
  return [...byId.values()];
}

async function upcoming(tx: Tx, of: PatientAnswer): Promise<Appointment[]> {
  const rows = await tx
    .select({ row: appointment })
    .from(appointment)
    .innerJoin(patient, eq(patient.id, appointment.patientId))
    .where(
      and(
        eq(patient.contactPhone, of.phoneE164),
        inArray(appointment.status, ['booked', 'confirmed']),
        gt(appointment.startsAt, new Date(of.now.getTime() - DAY)),
      ),
    )
    .orderBy(asc(appointment.startsAt));
  return rows
    .map((r) => r.row)
    .filter((r) => isAhead(r, of.now))
    .slice(0, MOST);
}

/** The appointment, held until the transaction ends: a member may be changing it. */
async function locked(tx: Tx, id: string): Promise<Appointment | null> {
  const [row] = await tx.select().from(appointment).where(eq(appointment.id, id)).for('update');
  return row ?? null;
}

/** The one appointment it is of: read again under its lock, so nothing old is confirmed. */
async function apply(tx: Tx, of: PatientAnswer, asked: Asked): Promise<After> {
  const row = await locked(tx, asked.row.id);
  if (row === null) return null;
  const now = { ...asked, row };
  if (!isAhead(row, of.now) || !speaks(now)) {
    await late(tx, of, row, asked.reminder);
    return null;
  }
  return of.answer === 'confirm' ? confirm(tx, of, now) : ask(tx, of, now);
}

async function confirm(tx: Tx, of: PatientAnswer, { row }: Asked): Promise<After> {
  const [request] = await tx
    .select({ at: messageReply.at })
    .from(messageReply)
    .where(
      and(
        eq(messageReply.appointmentId, row.id),
        eq(messageReply.kind, 'cancel_request'),
        isNull(messageReply.outcome),
      ),
    )
    .orderBy(desc(messageReply.at))
    .limit(1);
  // Delivered after the newer «إلغاء»: the last word stands.
  if (request && request.at > of.sentAt) return null;
  const { tenantId, requestId, now } = of;
  await closeReplies(tx, {
    tenantId,
    appointmentId: row.id,
    outcome: 'confirmed',
    handledBy: null,
    now,
  });
  if (row.status !== 'booked') return null;
  return of.answers.confirm(tx, { tenantId, appointmentId: row.id, requestId });
}

const replyOf = (of: PatientAnswer, { row, reminder }: Omit<Asked, 'requestedAt'>) => ({
  tenantId: of.tenantId,
  branchId: row.branchId,
  appointmentId: row.id,
  messageId: reminder?.id ?? null,
  subjectAt: row.startsAt,
  at: of.sentAt,
});

/** «إلغاء»: the appointment stands until a person decides (OD-266). */
async function ask(tx: Tx, of: PatientAnswer, asked: Asked): Promise<null> {
  const { tenantId, now } = of;
  const { id: appointmentId } = asked.row;
  // It says more than an unclear answer before it.
  const outcome = 'ended' as const;
  await closeReplies(tx, {
    tenantId,
    appointmentId,
    outcome,
    handledBy: null,
    now,
    kinds: ['unclear'],
  });
  await openReply(tx, { ...replyOf(of, asked), kind: 'cancel_request' }, now);
  return null;
}

const unclear = (tx: Tx, of: PatientAnswer, asked: Asked): Promise<void> =>
  openReply(tx, { ...replyOf(of, asked), kind: 'unclear' }, of.now);

/** Any other text: told of once for an appointment at one time, whatever came of it. */
async function unclearOnce(tx: Tx, of: PatientAnswer, asked: Asked): Promise<null> {
  const [told] = await tx
    .select({ id: messageReply.id })
    .from(messageReply)
    .where(
      and(
        eq(messageReply.appointmentId, asked.row.id),
        inArray(messageReply.kind, ['unclear', 'cancel_request']),
        eq(messageReply.subjectAt, asked.row.startsAt),
      ),
    )
    .limit(1);
  if (!told) await unclear(tx, of, asked);
  return null;
}

/** After the time, a move or a cancellation: nothing changes, and a person hears of it. */
async function late(
  tx: Tx,
  of: PatientAnswer,
  row: Appointment,
  reminder: MessageRow | null,
): Promise<void> {
  // The patient came, or asks for what is already so.
  if (row.status === 'waiting' || row.status === 'in_room' || row.status === 'done') return;
  if (row.status === 'cancelled' && of.answer === 'cancel') return;
  const subjectAt = reminder?.subjectAt ?? row.startsAt;
  await openReply(tx, { ...replyOf(of, { row, reminder }), subjectAt, kind: 'late' }, of.now);
}
