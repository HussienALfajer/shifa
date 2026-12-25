// What a patient asked to be told of a turn (spec A-11b criteria 16, 20, 46; slice A-11b-04): how many
// turns ahead, and how far away they are for «متى أنطلق؟». One row per appointment and account, kept
// until the shift ends; what was told already is kept with it, so no distance is told twice.
import { turnAlert, type Tx } from '@shifa/db';
import { and, eq, sql } from 'drizzle-orm';

export interface AlertChoice {
  near: number | null;
  travelMinutes: number | null;
}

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
export async function saveAlerts(
  tx: Tx,
  of: { tenantId: string; appointmentId: string; accountId: string; until: Date },
  choice: AlertChoice,
): Promise<void> {
  await tx
    .insert(turnAlert)
    .values({ ...of, ...choice })
    .onConflictDoUpdate({
      target: [turnAlert.tenantId, turnAlert.appointmentId, turnAlert.accountId],
      set: {
        ...choice,
        until: of.until,
        leaveToldAt: sql`case when ${turnAlert.travelMinutes} is not distinct from excluded.travel_minutes then ${turnAlert.leaveToldAt} end`,
        updatedAt: sql`now()`,
      },
    });
}
