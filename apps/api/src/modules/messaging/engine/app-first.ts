// The patient app before any other channel (spec A-09 criterion 10, spec A-11b criterion 28; ADR-0038): a
// message is in the inbox of every account linked to its chart before a push or WhatsApp is tried,
// once. The inbox keeps times and numbers; the app writes the words.
import { appointment, type MessageEventKey, messageAttempt, queueDelay, type Tx } from '@shifa/db';
import { and, eq, inArray } from 'drizzle-orm';
import type { ChartFacts } from './content.ts';
import type { MessageRow } from './ledger.ts';
import type { AppDevice, InboxMessage, PatientAppPort } from './ports.ts';
import type { PushAbout } from './push.ts';

/** `inbox:<id>` and `push:<id>` of the messages the app already has. */
export async function triedInApp(
  tx: Tx,
  rows: readonly MessageRow[],
  anyAccount: boolean,
): Promise<ReadonlySet<string>> {
  if (!anyAccount || rows.length === 0) return new Set();
  const found = await tx
    .select({ id: messageAttempt.messageId, channel: messageAttempt.channel })
    .from(messageAttempt)
    .where(
      and(
        inArray(
          messageAttempt.messageId,
          rows.map((r) => r.id),
        ),
        inArray(messageAttempt.channel, ['inbox', 'push']),
      ),
    );
  return new Set(found.map((f) => `${f.channel}:${f.id}`));
}

/** The app's inbox has every message of its account before any other channel is tried. */
export async function inboxFirst(
  tx: Tx,
  tenantId: string,
  of: {
    live: readonly MessageRow[];
    charts: ReadonlyMap<string, ChartFacts>;
    accounts: ReadonlyMap<string, AppDevice[]>;
    tried: ReadonlySet<string>;
    app: PatientAppPort;
  },
  now: Date,
): Promise<void> {
  const rows = of.live.filter(
    (r) => of.accounts.has(r.patientId) && !of.tried.has(`inbox:${r.id}`),
  );
  if (rows.length === 0) return;
  const seen = await seenAs(tx, rows);
  const delays = await minutesOf(tx, rows);
  for (const row of rows) {
    const { id, event, patientId, subjectAt, queueNumber, expectedAt } = row;
    const message: InboxMessage = {
      id,
      event,
      patientId,
      phoneE164: of.charts.get(patientId)?.phone ?? '',
      appointmentId: seen.get(row.appointmentId ?? '')?.id ?? null,
      subjectAt,
      queueNumber,
      expectedAt,
      delayMinutes: delays.get(row.delayId ?? '') ?? null,
    };
    if (!(await of.app.inbox(tx, message, now))) continue;
    await tx.insert(messageAttempt).values({
      tenantId,
      messageId: id,
      channel: 'inbox',
      state: 'sent',
      startedAt: now,
      sentAt: now,
    });
  }
}

const REMINDERS: ReadonlySet<MessageEventKey> = new Set(['reminder', 'reminder_soon']);

/** What the push of a message is about: ids, and of a reminder the version it was written for. */
export async function aboutOf(tx: Tx, row: MessageRow): Promise<PushAbout> {
  const seen = (await seenAs(tx, [row])).get(row.appointmentId ?? '');
  return {
    subject: `appt_${row.appointmentId ?? row.id}`,
    endsAt: row.endsAt,
    appointmentId: seen?.id,
    updatedAt: REMINDERS.has(row.event) ? seen?.updatedAt.toISOString() : undefined,
  };
}

/** The appointment as its patient sees it: a move asked for is shown on the one it is of. */
async function seenAs(
  tx: Tx,
  rows: readonly MessageRow[],
): Promise<ReadonlyMap<string, { id: string; updatedAt: Date }>> {
  const ids = rows.flatMap((r) => (r.appointmentId === null ? [] : [r.appointmentId]));
  if (ids.length === 0) return new Map();
  const found = await tx
    .select({
      id: appointment.id,
      moveOfId: appointment.moveOfId,
      updatedAt: appointment.updatedAt,
    })
    .from(appointment)
    .where(inArray(appointment.id, ids));
  return new Map(
    found.map(({ id, moveOfId, updatedAt }) => [id, { id: moveOfId ?? id, updatedAt }]),
  );
}

async function minutesOf(
  tx: Tx,
  rows: readonly MessageRow[],
): Promise<ReadonlyMap<string, number>> {
  const ids = rows.flatMap((r) => (r.delayId === null ? [] : [r.delayId]));
  if (ids.length === 0) return new Map();
  const found = await tx
    .select({ id: queueDelay.id, minutes: queueDelay.minutes })
    .from(queueDelay)
    .where(and(inArray(queueDelay.id, ids), eq(queueDelay.kind, 'minutes')));
  return new Map(found.map((d) => [d.id, d.minutes ?? 0]));
}
