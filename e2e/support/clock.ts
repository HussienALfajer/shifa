// What a journey cannot wait for (slice A-09-06): a reminder leaves a day before its appointment and
// never at night, and a warned number rests for 24 hours. These move the stored times of the
// throwaway database instead, as `expireSession()` does; what follows is the API's own work.
import pg from 'pg';
import { urls } from './run.ts';

async function change(sql: string, values: string[]): Promise<void> {
  const client = new pg.Client({ connectionString: urls().database });
  await client.connect();
  try {
    const result = await client.query(sql, values);
    if (result.rowCount !== 1) throw new Error(`${String(result.rowCount)} rows were moved`);
  } finally {
    await client.end();
  }
}

/** A zone where it is about noon now: outside the quiet hours whenever the journey runs. */
function noonZone(): string {
  const offset = 12 - new Date().getUTCHours();
  // POSIX names count the other way: Etc/GMT-3 is three hours ahead.
  return offset > 0 ? `Etc/GMT-${String(offset)}` : `Etc/GMT+${String(-offset)}`;
}

/** Runs `during` with noon on the branch's clock, then puts the clock back. */
export async function atNoon(branchId: string, during: () => Promise<void>): Promise<void> {
  const set = 'UPDATE branch SET time_zone = $2 WHERE id = $1';
  await change(set, [branchId, noonZone()]);
  try {
    await during();
  } finally {
    await change(set, [branchId, 'Asia/Damascus']);
  }
}

/** The appointment's reminder is due now. */
export const reminderFallsDue = (appointmentId: string) =>
  change(
    `UPDATE message SET due_at = now(), latest_at = now() + interval '1 hour'
      WHERE appointment_id = $1 AND event = 'reminder' AND state = 'waiting'`,
    [appointmentId],
  );

/** The number's turn is expected so many minutes from now: a booking of today may be past already. */
export const isExpectedIn = (appointmentId: string, minutes: number) =>
  change(
    `UPDATE appointment SET queue_expected_at = now() + make_interval(mins => $2::int) WHERE id = $1`,
    [appointmentId, String(minutes)],
  );

/** The 24 hours after a warning are over. */
export const pauseIsOver = (tenantId: string) =>
  change(
    `UPDATE whatsapp_session SET paused_until = now() - interval '1 minute'
      WHERE tenant_id = $1 AND needs_resume`,
    [tenantId],
  );
