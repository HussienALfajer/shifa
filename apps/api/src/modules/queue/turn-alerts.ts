// What a patient asked to be told of a turn (spec A-11b criteria 16, 20, 46; slice A-11b-04): how many
// turns ahead, and how far away they are for «متى أنطلق؟». One row per appointment and account, kept
// until the shift ends; what was told already is kept with it, so no distance is told twice.
import { type Tx, turnAlert } from '@shifa/db';
import { and, asc, eq, gt, inArray, isNotNull, isNull, lte, sql } from 'drizzle-orm';

export interface AlertChoice {
  near: number | null;
  travelMinutes: number | null;
}
export interface AlertOf {
  tenantId: string;
  appointmentId: string;
  accountId: string;
  until: Date;
}
export type AlertRow = typeof turnAlert.$inferSelect;

const DAY = 86_400_000;
const KEY = [turnAlert.tenantId, turnAlert.appointmentId, turnAlert.accountId];

const isOf = (appointmentId: string, accountId: string) =>
  and(eq(turnAlert.appointmentId, appointmentId), eq(turnAlert.accountId, accountId));

/** What this account chose for the appointment; undefined before a choice. */
export async function alertsOf(
  tx: Tx,
  appointmentId: string,
  accountId: string,
): Promise<AlertChoice | undefined> {
  const [row] = await tx
    .select({ near: turnAlert.near, travelMinutes: turnAlert.travelMinutes })
    .from(turnAlert)
    .where(isOf(appointmentId, accountId));
  return row;
}

/** Another distance is told again; another travel time moves the time to leave, so it too. */
export async function saveAlerts(tx: Tx, of: AlertOf, choice: AlertChoice): Promise<void> {
  await tx
    .insert(turnAlert)
    .values({ ...of, ...choice })
    .onConflictDoUpdate({
      target: KEY,
      set: {
        ...choice,
        until: of.until,
        leaveToldAt: sql`case when ${turnAlert.travelMinutes} is not distinct from excluded.travel_minutes then ${turnAlert.leaveToldAt} end`,
        updatedAt: sql`now()`,
      },
    });
}

/** The last choice holds for this appointment too; one made for it already stays. */
export async function keepAlerts(tx: Tx, of: AlertOf, choice: AlertChoice): Promise<void> {
  await tx
    .insert(turnAlert)
    .values({ ...of, ...choice })
    .onConflictDoNothing();
}

export async function alertRows(tx: Tx, appointmentIds: readonly string[]): Promise<AlertRow[]> {
  if (appointmentIds.length === 0) return [];
  return tx
    .select()
    .from(turnAlert)
    .where(inArray(turnAlert.appointmentId, [...appointmentIds]));
}

/** This distance was told. */
export async function nearTold(
  tx: Tx,
  of: AlertOf,
  choice: AlertChoice & { near: number },
): Promise<void> {
  await tx
    .insert(turnAlert)
    .values({ ...of, ...choice, nearTold: choice.near })
    .onConflictDoUpdate({
      target: KEY,
      // An appointment that moved said its new shift's end only about.
      set: { nearTold: choice.near, until: of.until, updatedAt: sql`now()` },
    });
}

/** Those who wait to hear when to leave, in the day to come. */
export const leaveWatchers = (tx: Tx, now: Date, limit: number): Promise<AlertRow[]> =>
  tx
    .select()
    .from(turnAlert)
    .where(
      and(
        isNotNull(turnAlert.travelMinutes),
        isNull(turnAlert.leaveToldAt),
        gt(turnAlert.until, now),
        lte(turnAlert.until, new Date(now.getTime() + DAY)),
      ),
    )
    .orderBy(asc(turnAlert.until), asc(turnAlert.appointmentId))
    .limit(limit)
    .for('update', { skipLocked: true });

/** Told, or nothing to tell any more. */
export async function leaveTold(tx: Tx, of: AlertRow, now: Date): Promise<void> {
  await tx
    .update(turnAlert)
    .set({ leaveToldAt: now, updatedAt: now })
    .where(isOf(of.appointmentId, of.accountId));
}
