// «هو الشخص نفسه» and «شخصان مختلفان» (spec A-11a criteria 20, 40; A-11b criterion 8; slice A-11a-04), in
// the caller's transaction: until the first visit the bookings of the chart that an online booking
// made go to the chart they belong on, and the empty one is archived. A chart that holds anything
// else is merged by A-03's merge. The patient's account is linked to the existing chart only where
// its proven phone is that chart's and the birth years agree: reception cannot open a chart to
// somebody by joining.
import type { OnlineChartAnswer } from '@shifa/db';
import {
  chartLink,
  invoice,
  onlineChart,
  patientCreditEntry,
  patientFieldValue,
  receipt,
  type Tx,
  uploadSession,
} from '@shifa/db';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { audit } from './chart-input.ts';
import { type ChartRow, findChart, nextStamp } from './charts.ts';
import { clinicalCountsOf } from './merge-clinical.ts';
import { joinDoctors, moveAppointments, moveMessages } from './merge-steps.ts';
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

/** Whether the chart holds nothing but its bookings: no visit, no money, no file, no field. */
export async function onlyBooked(tx: Tx, id: string): Promise<boolean> {
  const clinical = await clinicalCountsOf(tx, id);
  if (Object.values(clinical).some((n) => n > 0)) return false;
  const counts = [
    await tx.$count(invoice, eq(invoice.patientId, id)),
    await tx.$count(receipt, eq(receipt.patientId, id)),
    await tx.$count(patientCreditEntry, eq(patientCreditEntry.patientId, id)),
    await tx.$count(patientFieldValue, eq(patientFieldValue.patientId, id)),
    await tx.$count(uploadSession, eq(uploadSession.patientId, id)),
  ];
  return counts.every((n) => n === 0);
}

const yearOf = (row: ChartRow) => Number(row.birthDate.slice(0, 4));

/** Whether the two charts have one phone and birth years that agree (an estimate may be one off). */
export function sameHolder(online: ChartRow, existing: ChartRow): boolean {
  const apart = Math.abs(yearOf(online) - yearOf(existing));
  const allowed = online.birthDateEstimated || existing.birthDateEstimated ? 1 : 0;
  return online.contactPhone === existing.contactPhone && apart <= allowed;
}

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
  },
): Promise<void> {
  const { online, existing, now, requestId } = of;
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
  await tx
    .update(chartLink)
    .set(sameHolder(online, existing) ? { patientId: existing.id } : { endedAt: now })
    .where(and(eq(chartLink.patientId, online.id), isNull(chartLink.endedAt)));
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
