// The rows of «رسائل بانتظار الإرسال» (spec A-09 criteria 20-22, 36, 53; slice A-09-04): the open
// tasks of a branch whose message is still true, and how each is shown. The text is built from the
// wording and the appointment as they are now, as the worker would; a chart the member may not see
// and, without `billing.view`, an installment are left out before anything is counted.
import type { Task, TaskAction, WhatsAppStateName } from '@shifa/contracts';
import { message, messageTask, type TaskReason, type Tx } from '@shifa/db';
import { and, eq, gt, ne } from 'drizzle-orm';
import { bookedCharts } from '../../patients/index.ts';
import { isSupport, type MessagingWho, visibleTo } from '../access.ts';
import { carrierOf, wordsOf } from '../engine/carrier.ts';
import { chartFacts, type TextFacts, textFacts, textOf } from '../engine/content.ts';
import type { MessageRow } from '../engine/ledger.ts';
import type { TruthPorts } from '../engine/ports.ts';
import { archivedCharts, sortTruth } from '../engine/truth.ts';
import type { Place } from '../pages.ts';
import { memberNames } from '../replies/reply-store.ts';
import { sessionRow } from '../session-store.ts';
import { type TaskRow, unanswered } from './no-reply.ts';

/** A row of the list; `task` is null where nobody touched a reminder without an answer. */
export interface TaskItem {
  row: MessageRow;
  task: TaskRow | null;
  reason: TaskReason;
  callOnly: boolean;
}

/** WhatsApp is no use: no time is left, or they were reminded there and said nothing. */
const CALLED: ReadonlySet<TaskReason> = new Set(['too_late', 'opted_out', 'no_reply']);

const visible = async <T extends { row: MessageRow }>(
  tx: Tx,
  who: MessagingWho,
  rows: readonly T[],
): Promise<T[]> => {
  const seen = new Set(
    (
      await visibleTo(
        tx,
        who,
        rows.map((r) => r.row),
      )
    ).map((r) => r.id),
  );
  return rows.filter((r) => seen.has(r.row.id));
};

/** `callOnly` of each: also whoever stopped the messages since the task was made. */
export async function withCalls(
  tx: Tx,
  tenantId: string,
  rows: readonly Omit<TaskItem, 'callOnly'>[],
  now: Date,
): Promise<{ items: TaskItem[]; whatsapp: WhatsAppStateName }> {
  const { session, state } = await carrierOf(tx, tenantId, now);
  const charts = await chartFacts(
    tx,
    rows.map((r) => r.row.patientId),
  );
  const phones = [...charts.values()].map((c) => c.phone);
  const words = await wordsOf(tx, phones, session?.numberE164 ?? null);
  const items = rows.map((r) => ({
    ...r,
    callOnly:
      CALLED.has(r.reason) || words.get(charts.get(r.row.patientId)?.phone ?? '') === 'stopped',
  }));
  return { items, whatsapp: state };
}

/** What waits for a member in the branch, in no order; `quiet` apart: reminded, no answer. */
export async function waitingIn(
  tx: Tx,
  who: MessagingWho,
  branchId: string,
  of: { ports: TruthPorts; now: Date; quiet: boolean },
): Promise<{ open: Omit<TaskItem, 'callOnly'>[]; quiet: Omit<TaskItem, 'callOnly'>[] }> {
  const { ports, now } = of;
  const rows = await tx
    .select({ row: message, task: messageTask })
    .from(messageTask)
    .innerJoin(message, eq(message.id, messageTask.messageId))
    .where(
      and(
        eq(messageTask.branchId, branchId),
        eq(messageTask.state, 'open'),
        ne(messageTask.reason, 'no_reply'),
        gt(messageTask.closesAt, now),
      ),
    );
  const seen = await visible(tx, who, rows);
  const { live } = await sortTruth(
    tx,
    seen.map((s) => s.row),
    ports,
  );
  const true_ = new Set(live.map((l) => l.id));
  const open = seen
    .filter((s) => true_.has(s.row.id))
    .map((s) => ({ ...s, reason: s.task.reason }));
  if (!of.quiet) return { open, quiet: [] };
  const silent = await visible(tx, who, await unanswered(tx, { branchId }, now));
  const gone = await archivedCharts(
    tx,
    silent.map((s) => s.row.patientId),
  );
  return {
    open,
    quiet: silent
      .filter((s) => !gone.has(s.row.patientId))
      .map((s) => ({ ...s, reason: 'no_reply' as const })),
  };
}

/** When its appointment is, or its due day begins: the list's order. */
export const placeOfItem = ({ row }: Pick<TaskItem, 'row'>): Place => ({
  at:
    row.expectedAt ??
    row.subjectAt ??
    (row.dueDay === null ? row.endsAt : new Date(`${row.dueDay}T00:00:00Z`)),
  id: row.id,
});

/** What texts and names of `items` need, in a few reads. */
async function factsOf(tx: Tx, tenantId: string, items: readonly TaskItem[]) {
  const number = (await sessionRow(tx))?.numberE164 ?? null;
  return {
    texts: await textFacts(
      tx,
      tenantId,
      items.map((i) => i.row),
      number,
    ),
    charts: await bookedCharts(
      tx,
      items.map((i) => i.row.patientId),
    ),
    names: await memberNames(
      tx,
      items.map((i) => i.task?.takenBy ?? null),
    ),
  };
}

function allowedOf(item: TaskItem, memberId: string | null, now: Date): TaskAction[] {
  const { task, callOnly } = item;
  if (memberId === null || item.row.endsAt <= now) return [];
  if (task?.state === 'done' || task?.state === 'dismissed') return ['reopen'];
  if (task?.state === 'closed') return [];
  const taker = task?.takenBy ?? null;
  if (taker !== null && taker !== memberId) return ['take_over'];
  return callOnly ? ['done', 'dismiss'] : ['open', 'done', 'dismiss'];
}

/** The rows as the member reads them: a support session sees states only. */
export async function viewsOf(
  tx: Tx,
  who: MessagingWho,
  items: readonly TaskItem[],
  of: { memberId: string | null; now: Date },
): Promise<Task[]> {
  if (items.length === 0) return [];
  const { texts, charts, names } = await factsOf(tx, who.scope.tenantId, items);
  const support = isSupport(who);
  return items.map((item): Task => {
    const { row, task, reason, callOnly } = item;
    const { takenBy = null, takenAt = null } = task ?? {};
    return {
      id: task?.id ?? row.id,
      event: row.event,
      reason,
      patient: {
        id: row.patientId,
        name: support ? null : (charts.get(row.patientId)?.displayName ?? null),
      },
      phone: support ? null : (texts.charts.get(row.patientId)?.phone ?? null),
      appointment: appointmentOf(row, texts, support),
      dueDate: row.dueDay,
      text: support || callOnly ? null : textOf(row, texts, of.now).text,
      callOnly,
      taken:
        takenBy === null || takenAt === null
          ? null
          : {
              memberId: takenBy,
              name: support ? null : (names.get(takenBy) ?? null),
              at: takenAt.toISOString(),
            },
      closesAt: row.endsAt.toISOString(),
      version: task?.version ?? 0,
      allowed: support ? [] : allowedOf(item, of.memberId, of.now),
    };
  });
}

function appointmentOf(row: MessageRow, facts: TextFacts, support: boolean): Task['appointment'] {
  const at = row.expectedAt ?? row.subjectAt;
  if (row.appointmentId === null || at === null) return null;
  return {
    id: row.appointmentId,
    startsAt: at.toISOString(),
    doctorName: support ? null : (facts.doctors.get(row.doctorMemberId ?? '') ?? null),
  };
}
