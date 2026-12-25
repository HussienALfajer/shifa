// The patient's path (ADR-0063, spec A-11a; slice A-11a-04): the shifa_patient role, for what a
// signed-in patient reads of their own account and, one clinic at a time, of what they booked
// there, and for the times a device holds before anyone is signed in. It writes no clinic row. Its
// policies and privileges are listed in the classification and pinned by test/privileges.test.ts.
import { sql } from 'drizzle-orm';
import type { Pool } from 'pg';
import { type ShifaDb, withoutContext } from './client.ts';
import { type AppSettings, assertDeviceHmac, assertUuid, contextSetup } from './context.ts';
import { type CreateDbOptions, openPool } from './pool.ts';
import { runScoped, type Tx } from './transaction.ts';

export interface PatientDb {
  /** This account's own row, persons and consents; no clinic's row. */
  withAccount<T>(accountId: string, fn: (tx: Tx) => Promise<T>): Promise<T>;
  /** As withAccount(), plus what the account booked or is linked to in this one clinic. */
  withAccountIn<T>(accountId: string, clinicId: string, fn: (tx: Tx) => Promise<T>): Promise<T>;
  /** The holds of one device, by the keyed hash of its secret (64 hex digits); nothing else. */
  withDevice<T>(deviceHmac: string, fn: (tx: Tx) => Promise<T>): Promise<T>;
  /** Ends the pool at shutdown; later calls return the same promise. */
  close(): Promise<void>;
}

function runAsPatient<T>(pool: Pool, settings: AppSettings, fn: (tx: Tx) => Promise<T>) {
  return runScoped(pool, 'shifa_patient', contextSetup(settings), fn);
}

/** Opens a pool as shifa_patient (checked per connection like createDb()). */
export function createPatientDb(url: string, options: CreateDbOptions = {}): PatientDb {
  const { pool, close } = openPool(url, options);
  return {
    withAccount: async (accountId, fn) => {
      assertUuid('accountId', accountId);
      return runAsPatient(pool, { accountId }, fn);
    },
    withAccountIn: async (accountId, clinicId, fn) => {
      assertUuid('accountId', accountId);
      assertUuid('clinicId', clinicId);
      return runAsPatient(pool, { accountId, tenantId: clinicId }, fn);
    },
    withDevice: async (deviceHmac, fn) => {
      assertDeviceHmac(deviceHmac);
      return runAsPatient(pool, { deviceHmac }, fn);
    },
    close,
  };
}

/** The clinics the signed-in account has a booking or a link in (`withAccount()`): ids only. */
export async function patientClinics(tx: Tx): Promise<string[]> {
  const { rows } = await tx.execute<{ id: string }>(
    sql`select tenant_id::text as id from patient_clinics() order by 1`,
  );
  return rows.map((r) => r.id);
}

/** The clinics with an active chart on the signed-in account's proven number: ids only. */
export async function chartsOnMyPhone(tx: Tx): Promise<string[]> {
  const { rows } = await tx.execute<{ id: string }>(
    sql`select tenant_id::text as id from charts_on_my_phone() order by 1`,
  );
  return rows.map((r) => r.id);
}

/** Every clinic that holds a row with the account's id, an ended link's too (`withAuth()`): its erasing. */
export async function clinicsOfAccount(tx: Tx, accountId: string): Promise<string[]> {
  assertUuid('accountId', accountId);
  const { rows } = await tx.execute<{ id: string }>(
    sql`select tenant_id::text as id from clinics_of_account(${accountId}::uuid) order by 1`,
  );
  return rows.map((r) => r.id);
}

/** How many bookings to come these accounts have in all clinics; asked in a clinic's transaction. */
export async function accountActiveBookings(
  tx: Tx,
  accountIds: readonly string[],
  now: Date,
): Promise<number> {
  for (const id of accountIds) assertUuid('accountId', id);
  const { rows } = await tx.execute<{ n: number }>(
    sql`select coalesce(sum(account_active_bookings(a.id, ${now.toISOString()}::timestamptz)), 0)::int as n
          from unnest(${`{${accountIds.join(',')}}`}::uuid[]) as a(id)`,
  );
  return rows[0]?.n ?? 0;
}

/** Up to `batch` clinics with app news to send, or somebody to tell when to leave. */
export async function clinicsWithAppNews(db: ShifaDb, now: Date, batch: number): Promise<string[]> {
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{ tenant_id: string }>(
      sql`select tenant_id::text as tenant_id
            from app_clinics_due(${now.toISOString()}::timestamptz, ${batch}::integer)`,
    ),
  );
  return rows.map((r) => r.tenant_id);
}

/** Up to `batch` clinics with a request nobody answered in time. */
export async function clinicsWithRequestsDue(
  db: ShifaDb,
  now: Date,
  batch: number,
): Promise<string[]> {
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{ tenant_id: string }>(
      sql`select tenant_id::text as tenant_id
            from online_requests_due(${now.toISOString()}::timestamptz, ${batch}::integer)`,
    ),
  );
  return rows.map((r) => r.tenant_id);
}
