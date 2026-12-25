// The appointments an account may see, as they stand in the clinic (spec A-11a criterion 27, spec A-11b
// criterion 15; slices A-11a-04, A-11b-04): what it booked online, and every one of a chart it is
// linked to, whoever booked it. One the clinic made has no online terms of its own: it is cancelled
// until the doctor's deadline now, its fee is said at the clinic, and it is moved by the clinic.
import { ONLINE_RULES } from '@shifa/contracts';
import { appointment, chartLink, onlineBooking, type Tx } from '@shifa/db';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { AppointmentRow } from '../appointments/index.ts';
import { shownPapersOf } from '../clinical/index.ts';
import { appCharts, damascusToday, openWhy } from '../patients/index.ts';
import { deadlineHoursOf } from '../public-page/index.ts';

/** `online` false: the clinic made it, so nothing of it was agreed online. */
export type MyTerms = Pick<
  typeof onlineBooking.$inferSelect,
  'appointmentId' | 'personId' | 'deadlineHours' | 'moves' | 'shownFee'
> & { online: boolean };

export interface Mine {
  row: AppointmentRow;
  booking: MyTerms;
  /** The last move asked for, whatever became of it. */
  ask: AppointmentRow | null;
  /** Papers of its visit in «ملفي»; 0 while the file is not open. */
  papers: number;
}

/** Those of `ids` that are this account's, by its booking or by an active link to the chart. */
export async function minesOf(
  tx: Tx,
  accountId: string,
  ids: readonly string[],
  now: Date,
): Promise<Mine[]> {
  if (ids.length === 0) return [];
  const booked = await tx
    .select({ row: appointment, booking: onlineBooking })
    .from(appointment)
    .innerJoin(onlineBooking, eq(onlineBooking.appointmentId, appointment.id))
    .where(and(inArray(appointment.id, [...ids]), eq(onlineBooking.accountId, accountId)));
  const own = booked.map(({ row, booking }) => ({ row, booking: { ...booking, online: true } }));
  const seen = new Set(own.map(({ row }) => row.id));
  const all = [
    ...own,
    ...(await linked(
      tx,
      accountId,
      ids.filter((id) => !seen.has(id)),
      now,
    )),
  ];
  const asks = await tx
    .select()
    .from(appointment)
    .where(inArray(appointment.moveOfId, [...ids]))
    .orderBy(asc(appointment.createdAt), asc(appointment.id));
  const last = new Map(asks.map((ask) => [ask.moveOfId, ask]));
  const papers = await papersIn(
    tx,
    accountId,
    all.map((r) => r.row),
    now,
  );
  return all.map((r) => ({
    ...r,
    ask: last.get(r.row.id) ?? null,
    papers: papers.get(r.row.id) ?? 0,
  }));
}

/** What the clinic released of each one's visit, where the file of its chart is open today. */
async function papersIn(
  tx: Tx,
  accountId: string,
  rows: readonly AppointmentRow[],
  now: Date,
): Promise<ReadonlyMap<string, number>> {
  const charts = [...new Set(rows.map((r) => r.patientId))];
  if (charts.length === 0) return new Map();
  const { accountId: account, patientId, endedAt, access } = chartLink;
  const links = await tx
    .select()
    .from(chartLink)
    .where(
      and(eq(account, accountId), inArray(patientId, charts), isNull(endedAt), eq(access, 'file')),
    );
  if (links.length === 0) return new Map();
  const known = await appCharts(
    tx,
    links.map((l) => l.patientId),
  );
  const today = damascusToday({ now: () => now });
  const open = new Set(
    links.flatMap((link) => {
      const chart = known.get(link.patientId);
      return chart && openWhy(link, chart, today) !== null ? [link.patientId] : [];
    }),
  );
  return shownPapersOf(
    tx,
    rows.filter((r) => open.has(r.patientId)).map((r) => r.id),
  );
}

async function linked(
  tx: Tx,
  accountId: string,
  ids: readonly string[],
  now: Date,
): Promise<Omit<Mine, 'ask' | 'papers'>[]> {
  if (ids.length === 0) return [];
  const rows = await tx
    .select({ row: appointment, booking: onlineBooking, personId: chartLink.personId })
    .from(appointment)
    .innerJoin(
      chartLink,
      and(
        eq(chartLink.patientId, appointment.patientId),
        eq(chartLink.accountId, accountId),
        isNull(chartLink.endedAt),
      ),
    )
    .leftJoin(onlineBooking, eq(onlineBooking.appointmentId, appointment.id))
    // A move that is asked for is shown on the appointment it is of.
    .where(and(inArray(appointment.id, [...ids]), isNull(appointment.moveOfId)))
    .orderBy(asc(chartLink.createdAt), asc(chartLink.id));
  const first = [...new Map([...rows].reverse().map((r) => [r.row.id, r])).values()].reverse();
  const deadline = first.some((r) => r.booking === null) ? await deadlineHoursOf(tx, now) : null;
  return first.map(({ row, booking, personId }) => ({
    row,
    booking: booking
      ? { ...booking, personId, online: true }
      : {
          appointmentId: row.id,
          personId,
          deadlineHours: deadline?.(row.memberId, row.branchId) ?? ONLINE_RULES.deadlineHours,
          moves: 0,
          shownFee: { kind: 'at_clinic' },
          online: false,
        },
  }));
}
