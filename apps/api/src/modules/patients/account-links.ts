// The links of patients' accounts to a chart (A-11a-04; ADR-0063): what lets an account read the
// chart's appointments. A link stands on the account's proven phone being the chart's, so it ends
// with that. A link that opens the file is A-11b's: reception made it with the person before them.
import { chartLink, type Tx } from '@shifa/db';
import { and, eq, isNull } from 'drizzle-orm';
import type { ChartRow } from './charts.ts';

type Holder = Pick<ChartRow, 'contactPhone' | 'birthDate' | 'birthDateEstimated'>;

const yearOf = (row: Holder) => Number(row.birthDate.slice(0, 4));

/** Whether the two charts have one phone and birth years that agree (an estimate may be one off). */
export function sameHolder(a: Holder, b: Holder): boolean {
  const apart = Math.abs(yearOf(a) - yearOf(b));
  const allowed = a.birthDateEstimated || b.birthDateEstimated ? 1 : 0;
  return a.contactPhone === b.contactPhone && apart <= allowed;
}

/** Ends the open links of the chart that show its appointments. */
export async function endLinks(tx: Tx, patientId: string, now: Date): Promise<void> {
  await tx
    .update(chartLink)
    .set({ endedAt: now })
    .where(
      and(
        eq(chartLink.patientId, patientId),
        eq(chartLink.access, 'appointments'),
        isNull(chartLink.endedAt),
      ),
    );
}

/** Before a merge moves the other chart's links: those that `merged` would not carry end. */
export async function endStrayLinks(
  tx: Tx,
  of: { keep: ChartRow; other: ChartRow; merged: Holder; now: Date },
): Promise<void> {
  const { keep, other, merged, now } = of;
  if (keep.contactPhone !== merged.contactPhone) await endLinks(tx, keep.id, now);
  if (!sameHolder(other, merged)) await endLinks(tx, other.id, now);
}
