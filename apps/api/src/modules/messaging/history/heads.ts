// How messages stand, for the chart's and the appointment's «الرسائل» (spec A-09 criterion 12; slice
// A-09-04): ids, times, states and who sent one by hand. Never a text, a name of a patient or a
// phone; nothing says "sent" before it left. Reading them is a read of the chart, so it is audited.
import type { MessageHead, MessageHistory, MessageState } from '@shifa/contracts';
import { auditEvent, message, messageTask, patient, type Tx, verifiedPhone } from '@shifa/db';
import { and, count, desc, eq, inArray, ne } from 'drizzle-orm';
import type { ReadAudit, TenantDb } from '../../../access/index.ts';
import { isSupport, type MessagingWho, rolesIn, seesBilling } from '../access.ts';
import type { MessageRow } from '../engine/ledger.ts';
import { optInsOf } from '../opt-in-state.ts';
import { pageOf, type Place, placeAt } from '../pages.ts';
import { memberNames } from '../replies/reply-store.ts';

const PAGE = 30;
/** A year of one chart's messages is far below this. */
const MOST = 2000;

/** One in a channel's hands has not left yet, as far as anyone knows. */
export const stateOf = (row: Pick<MessageRow, 'state'>): MessageState =>
  row.state === 'sending' ? 'waiting' : row.state;

const iso = (at: Date | null): string | null => at?.toISOString() ?? null;

function since(row: MessageRow): Date {
  const { state, sentAt, deliveredAt, readAt, updatedAt } = row;
  if (state === 'read') return readAt ?? updatedAt;
  if (state === 'delivered') return deliveredAt ?? updatedAt;
  return state === 'sent' ? (sentAt ?? updatedAt) : updatedAt;
}

/** The rows as the screens show them; `byName` is null in a support session. */
export async function headsOf(
  tx: Tx,
  who: MessagingWho,
  rows: readonly MessageRow[],
): Promise<MessageHead[]> {
  if (rows.length === 0) return [];
  const done = await tx
    .select({ messageId: messageTask.messageId, by: messageTask.handledBy })
    .from(messageTask)
    .where(
      and(
        inArray(
          messageTask.messageId,
          rows.map((r) => r.id),
        ),
        eq(messageTask.state, 'done'),
        ne(messageTask.reason, 'no_reply'),
      ),
    );
  const names = isSupport(who)
    ? new Map<string, string>()
    : await memberNames(
        tx,
        done.map((d) => d.by),
      );
  const byId = new Map(done.map((d) => [d.messageId, names.get(d.by ?? '') ?? null]));
  return rows.map((row): MessageHead => {
    const state = stateOf(row);
    return {
      id: row.id,
      event: row.event,
      appointmentId: row.appointmentId,
      subjectAt: iso(row.expectedAt ?? row.subjectAt),
      dueDate: row.dueDay,
      channel: row.channel,
      state,
      at: since(row).toISOString(),
      dueAt: state === 'waiting' ? iso(row.dueAt) : null,
      reason: row.reason,
      byName: byId.get(row.id) ?? null,
    };
  });
}

/**
 * A chart's messages, or one appointment's, newest first, with what its phone said to the clinic.
 * The caller checked that the member may see the chart (and the appointment).
 */
export async function messageHistory(
  tx: Tx,
  who: MessagingWho,
  of: { patientId: string; appointmentId?: string; cursor?: string | undefined },
): Promise<MessageHistory> {
  const after = placeAt(of.cursor);
  const rows = await tx
    .select()
    .from(message)
    .where(
      of.appointmentId === undefined
        ? eq(message.patientId, of.patientId)
        : eq(message.appointmentId, of.appointmentId),
    )
    .orderBy(desc(message.createdAt), desc(message.id))
    .limit(MOST);
  // Without `billing.view` in its branch, an installment's message does not exist.
  const shown = rows.filter((r) => r.event !== 'installment' || seesBilling(who, r.branchId));
  const place = (r: MessageRow): Place => ({ at: r.createdAt, id: r.id });
  const page = pageOf(shown, { place, after, size: PAGE, desc: true });
  return {
    optIn: await optInOf(tx, of.patientId),
    items: await headsOf(tx, who, page.items),
    nextCursor: page.nextCursor,
  };
}

async function optInOf(tx: Tx, patientId: string): Promise<MessageHistory['optIn']> {
  const [chart] = await tx
    .select({ phone: patient.contactPhone })
    .from(patient)
    .where(eq(patient.id, patientId));
  const phone = chart?.phone ?? '';
  const { state, since: at } = (await optInsOf(tx, [phone]))(phone);
  const [family] = await tx
    .select({ n: count() })
    .from(patient)
    .where(and(eq(patient.contactPhone, phone), eq(patient.state, 'active')));
  const [proof] = await tx
    .select({ at: verifiedPhone.verifiedAt })
    .from(verifiedPhone)
    .where(eq(verifiedPhone.phoneE164, phone));
  return { state, since: iso(at), charts: family?.n ?? 0, phoneVerifiedAt: iso(proof?.at ?? null) };
}

/** The audit row of reading a chart's messages, or the text of one: codes and ids only. */
function readRow(who: MessagingWho, patientId: string, requestId: string): ReadAudit {
  const { branchId } = who.scope;
  const grantId = who.principal.support?.grantId;
  return {
    event: 'patient.chart_viewed',
    targetId: patientId,
    requestId,
    data: {
      part: 'messages',
      roles: [...new Set(rolesIn(who.principal, branchId))].sort(),
      branchId,
      sensitiveIncluded: false,
      ...(grantId === undefined ? {} : { grantId }),
    },
  };
}

/**
 * Runs `read` with its audit row in the same transaction; a support session's READ ONLY one cannot
 * hold it, so there it follows the read and the request fails with it.
 */
export async function auditedMessages<T>(
  tenants: TenantDb,
  who: MessagingWho,
  requestId: string,
  read: (tx: Tx) => Promise<{ answer: T; patientId: string }>,
): Promise<T> {
  const support = who.scope.readOnly === true;
  const { answer, row } = await tenants.run(who.scope, async (tx) => {
    const done = await read(tx);
    const audit = readRow(who, done.patientId, requestId);
    if (!support) {
      const { tenantId, userId: actorId } = who.scope;
      await tx.insert(auditEvent).values({ ...audit, tenantId, actorId });
    }
    return { answer: done.answer, row: audit };
  });
  if (support) await tenants.recordRead(who.scope, row);
  return answer;
}
