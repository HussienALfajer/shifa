// What a booking, a move or a cancellation tells the patient, and the reminders of its new time
// (spec A-09 criteria 1–3, 6; slice A-09-03), in the transaction of that change. Each change drops
// whatever the appointment still had waiting and plans anew, so only the last state is ever told.
// A walk-in stands in the clinic: nobody writes to them.
import { appointment, branch, type DropReason, message, type Tx } from '@shifa/db';
import { and, eq, gt, inArray, like } from 'drizzle-orm';
import { carrierOf, lateReason, refusalOf, wordsOf } from './carrier.ts';
import { chartFacts } from './content.ts';
import { drop, eventsOn, type NewMessage, plan, toTasks } from './ledger.ts';
import { newsWindow, reminderWindow, type Window } from './timing.ts';

export type AppointmentRow = Pick<
  typeof appointment.$inferSelect,
  | 'tenantId'
  | 'id'
  | 'patientId'
  | 'memberId'
  | 'branchId'
  | 'startsAt'
  | 'queueNumber'
  | 'queueExpectedAt'
  | 'source'
>;
/** The clinic's answer to what a patient asked for online, or that none came (A-11a-04). */
type Answered = 'request_accepted' | 'request_declined' | 'request_unanswered';
type News = 'booked' | 'moved' | 'cancelled' | Answered;
type Reminder = 'reminder' | 'reminder_soon';

const HOUR = 3_600_000;

/** When the patient is expected: a number's own time, not its shift's start. */
export const expectedAt = (row: Pick<AppointmentRow, 'startsAt' | 'queueExpectedAt'>): Date =>
  row.queueExpectedAt ?? row.startsAt;

/** The appointment, event and time a message is of. */
export const keyOf = (event: News | Reminder, row: AppointmentRow): string =>
  `${event}:${row.id}:${expectedAt(row).toISOString()}${
    row.queueNumber === null ? '' : `:${String(row.queueNumber)}`
  }`;

export function messageOf(
  event: News | Reminder,
  row: AppointmentRow,
  key: string,
  window: Window,
): NewMessage {
  return {
    tenantId: row.tenantId,
    event,
    key,
    patientId: row.patientId,
    branchId: row.branchId,
    doctorMemberId: row.memberId,
    appointmentId: row.id,
    subjectAt: row.startsAt,
    queueNumber: row.queueNumber,
    expectedAt: row.queueExpectedAt,
    dueAt: window.dueAt,
    latestAt: window.latestAt,
    endsAt: expectedAt(row),
  };
}

/** Whether the patient would notice: another time, number or doctor. */
export function sameForPatient(a: AppointmentRow, b: AppointmentRow): boolean {
  return (
    expectedAt(a).getTime() === expectedAt(b).getTime() &&
    a.queueNumber === b.queueNumber &&
    a.memberId === b.memberId
  );
}

/** Drops what an appointment still had waiting, for a member's hand too. */
export async function dropOfAppointment(
  tx: Tx,
  appointmentId: string,
  reason: DropReason,
  now: Date,
): Promise<void> {
  const rows = await tx
    .select({ id: message.id, branchId: message.branchId })
    .from(message)
    .where(
      and(
        eq(message.appointmentId, appointmentId),
        inArray(message.state, ['waiting', 'manual', 'maybe']),
      ),
    );
  await drop(tx, rows, reason, now);
}

/**
 * The appointment as it is after the change. `before` is the row a move started from: a change the
 * patient would not notice (a room, a type) tells nothing.
 */
export async function appointmentTold(
  tx: Tx,
  event: News,
  of: { row: AppointmentRow; before?: AppointmentRow; now: Date },
): Promise<void> {
  const { row, before, now } = of;
  if (row.source === 'walk_in') return;
  if (event === 'moved' && before !== undefined && sameForPatient(before, row)) return;
  if (event !== 'booked') await dropOfAppointment(tx, row.id, 'changed', now);
  const on = await eventsOn(tx);
  const zone = (await zonesOf(tx, [row.branchId])).get(row.branchId) ?? 'UTC';
  const until = expectedAt(row);
  const rows: NewMessage[] = [];
  /** Too late for a message by itself: a member calls or writes. */
  const late = new Set<string>();
  if (on.has(event) && until > now) {
    const key = event === 'booked' ? keyOf(event, row) : await freeKey(tx, keyOf(event, row));
    // Of a move, the old time matters too: the patient would come then.
    const old = before === undefined ? until : expectedAt(before);
    const by = old > now && old < until ? old : until;
    const window = newsWindow({ now, by, zone, key });
    if (window !== null) rows.push(messageOf(event, row, key, window));
    else if (event !== 'booked') {
      late.add(key);
      rows.push(messageOf(event, row, key, { dueAt: now, latestAt: now }));
    }
  }
  const ended = event === 'cancelled' || event === 'request_declined';
  if (!ended && event !== 'request_unanswered')
    rows.push(...reminders(row, { on, zone, now, madeAt: now }));
  const written = await plan(tx, rows, now);
  const byHand = written.filter((m) => late.has(m.key));
  if (byHand.length === 0) return;
  // Someone who wants no messages is called, never written to (criterion 22).
  const { session, state } = await carrierOf(tx, row.tenantId, now);
  const phone = (await chartFacts(tx, [row.patientId])).get(row.patientId)?.phone ?? '';
  const words = await wordsOf(tx, [phone], session?.numberE164 ?? null);
  const reason = lateReason(refusalOf(words.get(phone), state));
  await toTasks(
    tx,
    byHand.map((m) => ({ row: m, reason })),
    now,
  );
}

/** The first of `key`, `key#2`, …: back at a time it had before, the patient is told once more. */
export async function freeKey(tx: Tx, key: string): Promise<string> {
  const rows = await tx
    .select({ key: message.key })
    .from(message)
    .where(like(message.key, `${key}%`));
  const taken = new Set(rows.map((r) => r.key));
  if (!taken.has(key)) return key;
  let n = 2;
  while (taken.has(`${key}#${String(n)}`)) n += 1;
  return `${key}#${String(n)}`;
}

function reminders(
  row: AppointmentRow,
  of: { on: ReadonlySet<string>; zone: string; now: Date; madeAt: Date },
): NewMessage[] {
  return (['reminder', 'reminder_soon'] as const).flatMap((event) => {
    if (!of.on.has(event)) return [];
    const key = keyOf(event, row);
    const window = reminderWindow({ event, ...of, startsAt: expectedAt(row), key });
    return window === null ? [] : [messageOf(event, row, key, window)];
  });
}

/** The reminder was switched on: every booking still ahead gets its own. */
export async function planReminders(tx: Tx, event: Reminder, now: Date): Promise<void> {
  const rows = await tx
    .select()
    .from(appointment)
    .where(
      and(
        inArray(appointment.status, ['booked', 'confirmed']),
        gt(appointment.startsAt, new Date(now.getTime() - 12 * HOUR)),
      ),
    );
  // A-11a-04: a request is no appointment to be reminded of until it is accepted.
  const ahead = rows.filter(
    (r) => r.source !== 'walk_in' && r.approval !== 'waiting' && expectedAt(r) > now,
  );
  const zones = await zonesOf(
    tx,
    ahead.map((r) => r.branchId),
  );
  const on = new Set([event]);
  await plan(
    tx,
    ahead.flatMap((r) =>
      reminders(r, { on, zone: zones.get(r.branchId) ?? 'UTC', now, madeAt: r.createdAt }),
    ),
    now,
  );
}

/** Each branch's zone. */
export async function zonesOf(
  tx: Tx,
  branchIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  const ids = [...new Set(branchIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: branch.id, zone: branch.timeZone })
    .from(branch)
    .where(inArray(branch.id, ids));
  return new Map(rows.map((r) => [r.id, r.zone]));
}
