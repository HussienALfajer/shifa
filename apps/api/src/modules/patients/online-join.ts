// «هو الشخص نفسه» and «شخصان مختلفان» (spec A-11a criteria 20, 40; A-11b criterion 8; slice A-11a-04), in
// the caller's transaction: until the first visit the bookings of the chart that an online booking
// made go to the chart they belong on, and the empty one is archived. A chart that holds anything
// else is merged by A-03's merge. The patient's account is linked to the existing chart only where
// its proven phone is that chart's and the birth years agree: reception cannot open a chart to
// somebody by joining.
import type { OnlineChartAnswer } from '@shifa/db';
import {
  historyItem,
  invoice,
  onlineChart,
  patientCreditEntry,
  patientFieldValue,
  receipt,
  type Tx,
  uploadSession,
} from '@shifa/db';
import { and, eq, isNull, or, sql } from 'drizzle-orm';
import { NO_PERSON, type RequestScope } from '../../access/index.ts';
import { audit } from './chart-input.ts';
import { type ChartRow, findChart, nextStamp } from './charts.ts';
import { endLinksOfOther, moveLinks, settleMergedLinks } from './link-changes.ts';
import { clinicalCountsOf, moveHistory } from './merge-clinical.ts';
import { joinDoctors, moveAppointments, moveMessages, moveSharing } from './merge-steps.ts';
import { archiveJoined } from './online-charts.ts';
import { viewerOf } from './visibility.ts';

export type OnlineChartRow = typeof onlineChart.$inferSelect;

/** What an online booking made of the chart `id`, or none; held for the change with `lock`. */
export async function onlineChartOf(
  tx: Tx,
  id: string,
  lock = false,
): Promise<OnlineChartRow | undefined> {
  const query = tx.select().from(onlineChart).where(eq(onlineChart.patientId, id));
  const [row] = lock ? await query.for('update') : await query;
  return row;
}

/**
 * The chart a booking made and the one it looks like, while both are active, nobody has answered and
 * a member with `roles` may see both; else null. With `lock` both are held, in id order.
 */
export async function chartPair(
  tx: Tx,
  scope: RequestScope,
  of: { row: OnlineChartRow; roles: readonly string[]; lock?: boolean },
): Promise<{ online: ChartRow; existing: ChartRow } | null> {
  const { patientId, similarId, answer: answered } = of.row;
  if (answered !== null || similarId === null) return null;
  const viewer = await viewerOf(tx, scope.tenantId, scope.userId, of.roles);
  const rows = new Map<string, ChartRow>();
  for (const id of [patientId, similarId].sort()) {
    const chart = await findChart(tx, id, viewer, { lock: of.lock === true });
    if (chart?.state !== 'active') return null;
    rows.set(id, chart);
  }
  const [online, existing] = [rows.get(patientId), rows.get(similarId)];
  return online && existing ? { online, existing } : null;
}

/**
 * Whether the chart holds nothing but its bookings, and what the patient said of their health in the
 * app that no member touched: no visit, no money, no file, no field.
 */
export async function onlyBooked(tx: Tx, id: string): Promise<boolean> {
  const { history, ...clinical } = await clinicalCountsOf(tx, id);
  if (Object.values(clinical).some((n) => n > 0)) return false;
  if (history > (await tx.$count(historyItem, saidOnly(id)))) return false;
  const counts = [
    await tx.$count(invoice, eq(invoice.patientId, id)),
    await tx.$count(receipt, eq(receipt.patientId, id)),
    await tx.$count(patientCreditEntry, eq(patientCreditEntry.patientId, id)),
    await tx.$count(patientFieldValue, eq(patientFieldValue.patientId, id)),
    await tx.$count(uploadSession, eq(uploadSession.patientId, id)),
  ];
  return counts.every((n) => n === 0);
}

/** What an account said of the chart's patient, as it said it. */
const saidOnly = (patientId: string) =>
  and(
    eq(historyItem.patientId, patientId),
    isNull(historyItem.combinedIntoId),
    eq(historyItem.source, 'self_reported'),
    eq(historyItem.savedBy, NO_PERSON),
    or(isNull(historyItem.endedBy), eq(historyItem.endedBy, NO_PERSON)),
  );

/** The caller holds both charts and saw them active and `online` holding bookings alone. */
export async function joinOnlineChart(
  tx: Tx,
  scope: RequestScope,
  of: {
    online: ChartRow;
    existing: ChartRow;
    commandId: string;
    now: Date;
    requestId: string;
    /** The key that links know a number by. */
    key: Buffer;
  },
): Promise<void> {
  const { online, existing, now, requestId, key } = of;
  const { tenantId, userId: actorId } = scope;
  const merge = {
    tenantId,
    keepId: existing.id,
    otherId: online.id,
    actorId,
    requestId,
    at: nextStamp(now, online.updatedAt),
  };
  await joinDoctors(tx, merge);
  await moveAppointments(tx, merge);
  await moveMessages(tx, merge);
  await moveHistory(tx, merge);
  const actor = { scope, requestId, now };
  await endLinksOfOther(tx, actor, { online, existing, key });
  await settleMergedLinks(tx, actor, { keep: existing, other: online, merged: existing });
  await moveLinks(tx, actor, { from: online.id, to: existing.id });
  await moveSharing(tx, merge);
  await answer(tx, scope, { id: online.id, answer: 'joined', commandId: of.commandId, now });
  await audit(tx, scope, 'patient.online_joined', online.id, requestId, { into: existing.id });
  await archiveJoined(tx, scope, online, now, requestId);
}

export async function keepOnlineChart(
  tx: Tx,
  scope: RequestScope,
  of: { id: string; commandId: string; now: Date; requestId: string },
): Promise<void> {
  await answer(tx, scope, { ...of, answer: 'kept' });
  await audit(tx, scope, 'patient.online_kept', of.id, of.requestId);
}

async function answer(
  tx: Tx,
  scope: RequestScope,
  of: { id: string; answer: OnlineChartAnswer; commandId: string; now: Date },
): Promise<void> {
  await tx
    .update(onlineChart)
    .set({
      answer: of.answer,
      answeredAt: of.now,
      answeredBy: scope.userId,
      commandId: of.commandId,
      version: sql`${onlineChart.version} + 1`,
    })
    .where(eq(onlineChart.patientId, of.id));
}
