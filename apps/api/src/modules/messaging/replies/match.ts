// Whose appointment a patient's answer is of, and what it does (spec A-09 criteria 17, 18; OD-266;
// slice A-09-04), in the webhook's transaction. «تأكيد» confirms by itself; «إلغاء» only asks a
// person; anything unsure changes nothing and goes to a person. An answer that quotes one of our
// messages is of that appointment. Another is of the phone's reminders without an answer: applied
// when there is exactly one, unclear on each when there are several (a family's phone). After the
// time, or once it was moved or cancelled, it is late; an «إلغاء» older than the last decision is
// unclear. The text is used here and forgotten.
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
/** WhatsApp's clock counts whole seconds, and ours may be a little ahead of it. */
const SKEW_MS = 30_000;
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
  /** When we first asked of the time it has now; null when unknown, or when it was quoted. */
  askedAt: Date | null;
}

type After = ((scope: RequestScope) => Promise<void>) | null;

const waits = (row: Appointment): boolean => row.status === 'booked' || row.status === 'confirmed';
const isAhead = (row: Appointment, now: Date): boolean => waits(row) && expectedAt(row) > now;

/** Whether the message still speaks of the appointment as it is. */
const speaksOf = (m: MessageRow, row: Appointment): boolean =>
  m.subjectAt?.getTime() === row.startsAt.getTime() &&
  m.queueNumber === row.queueNumber &&
  m.doctorMemberId === row.memberId;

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
  const asked = { row, reminder: quoted, requestedAt: null, askedAt: null };
  if (of.answer !== null && !(await isTheirs(tx, row, of.phoneE164))) {
    await unclear(tx, of, asked);
    return null;
  }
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
  const ahead = await upcoming(tx, of);
  // Of a time that was moved, it is late. Else what they still have ahead comes first, though nobody
  // reminded them of it yet: a person asks what they meant.
  const wasMoved = last !== undefined && isAhead(last.row, of.now);
  if (ahead.length > 0 && !wasMoved) {
    for (const row of ahead) {
      await unclear(tx, of, { row, reminder: null, requestedAt: null, askedAt: null });
    }
    return null;
  }
  if (last) {
    const row = await locked(tx, last.row.id);
    if (row) await late(tx, of, row, last.reminder);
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
    const same = known !== undefined && speaks(known);
    if (same && !speaksOf(reminder, row)) continue;
    const askedAt = same ? known.askedAt : reminder.sentAt;
    byId.delete(row.id);
    byId.set(row.id, { row, reminder, requestedAt: requestedAt.get(row.id) ?? null, askedAt });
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
  return (
    rows
      .map((r) => r.row)
      // A-11a-04: nothing was asked of a request that waits for the clinic.
      .filter((r) => r.approval !== 'waiting' && isAhead(r, of.now))
      .slice(0, MOST)
  );
}

/** Whether the phone is the chart's now: one that was removed speaks for nobody. */
async function isTheirs(tx: Tx, row: Appointment, phone: string): Promise<boolean> {
  const [chart] = await tx
    .select({ id: patient.id })
    .from(patient)
    .where(and(eq(patient.id, row.patientId), eq(patient.contactPhone, phone)));
  return chart !== undefined;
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
  // Written before we asked of this time, or from a phone the chart no longer has: a person asks.
  const early = asked.askedAt !== null && of.sentAt.getTime() + SKEW_MS < asked.askedAt.getTime();
  if (early || !(await isTheirs(tx, row, of.phoneE164))) {
    await unclear(tx, of, now);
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

const replyOf = (of: PatientAnswer, { row, reminder }: Pick<Asked, 'row' | 'reminder'>) => ({
  tenantId: of.tenantId,
  branchId: row.branchId,
  appointmentId: row.id,
  messageId: reminder?.id ?? null,
  subjectAt: row.startsAt,
  at: of.sentAt,
});

/**
 * Whether the appointment was confirmed, or a request to cancel it answered, after the patient wrote:
 * a word may be heard hours late (audit M-2). One that still waits says the same as this one.
 */
async function decidedSince(tx: Tx, of: PatientAnswer, appointmentId: string): Promise<boolean> {
  const written = new Date(of.sentAt.getTime() + SKEW_MS);
  const requests = await tx
    .select({ outcome: messageReply.outcome, handledAt: messageReply.handledAt })
    .from(messageReply)
    .where(
      and(eq(messageReply.appointmentId, appointmentId), eq(messageReply.kind, 'cancel_request')),
    );
  if (requests.some((r) => r.outcome === null)) return false;
  if (requests.some((r) => r.handledAt !== null && r.handledAt > written)) return true;
  return of.answers.confirmedAfter(tx, appointmentId, written);
}

/**
 * «إلغاء»: the appointment stands until a person decides (OD-266). One written before a later decision
 * is unclear, so nobody cancels on it by one press; it is not dropped, as a «تأكيد» by WhatsApp is
 * dated when we heard it and may be the older word.
 */
async function ask(tx: Tx, of: PatientAnswer, asked: Asked): Promise<null> {
  const { tenantId, now } = of;
  const { id: appointmentId } = asked.row;
  if (await decidedSince(tx, of, appointmentId)) {
    await unclear(tx, of, asked);
    return null;
  }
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

/** Under the appointment's lock: one that is being cancelled or moved leaves no question behind. */
async function unclear(tx: Tx, of: PatientAnswer, asked: Asked): Promise<void> {
  const row = await locked(tx, asked.row.id);
  if (row === null || !isAhead(row, of.now)) return;
  await openReply(tx, { ...replyOf(of, { ...asked, row }), kind: 'unclear' }, of.now);
}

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
