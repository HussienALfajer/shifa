// The `app.*` settings every policy may read, and the one statement that sets them. Every wrapper
// (withTenant, the auth wrappers, withPlatformAdmin, ping) sets or clears all of them with
// `set_config(..., true)`, so a session-level value left on a pooled connection never applies
// and nothing outlives the transaction (ADR-0030). `app.late_movement` (A-06-08, OD-208) is always
// cleared here: only the offline sync turns it on, inside its own transaction (`allowLateMovement`),
// to write a late receipt on a session closed meanwhile. `app.refund_receipt` (A-06-08) is cleared
// here too: a refund write names its receipt so the invoice guard takes the fall in what the
// invoice has paid even when the refund is written in a savepoint (`markRefund`).
import { type SQL, sql } from 'drizzle-orm';
import { IDLE_IN_TRANSACTION_MS, LOCK_TIMEOUT_MS, STATEMENT_TIMEOUT_MS } from './limits.ts';

export interface AppSettings {
  /** Read by current_tenant_id(): tenant RLS policies. */
  tenantId?: string | undefined;
  branchId?: string | undefined;
  /** Read by current_user_id(): identity and own-membership policies. */
  userId?: string | undefined;
  /** The platform event of a withPlatformAdmin() transaction ('' elsewhere). */
  adminReason?: string | undefined;
  /** Read by current_link_token_hash(): the shifa_auth setup-link policy. */
  linkTokenHash?: string | undefined;
  /** Read by current_account_id(): the signed-in patient's policies (A-11a-04). */
  accountId?: string | undefined;
  /** Read by current_device_hmac(): the holds of the asking device (A-11a-04). */
  deviceHmac?: string | undefined;
}

/** Raised before any SQL is sent when a context value is malformed. */
export class TenantContextError extends Error {
  override name = 'TenantContextError';
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHA256_HEX = /^[0-9a-f]{64}$/;

export function assertUuid(field: string, value: unknown): asserts value is string {
  if (typeof value !== 'string' || !UUID.test(value)) {
    // The value itself is not echoed: it may be user input.
    throw new TenantContextError(`${field} must be a UUID`);
  }
}

export function assertTokenHash(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !SHA256_HEX.test(value)) {
    throw new TenantContextError('the setup-link token hash must be 64 lower-case hex digits');
  }
}

export function assertDeviceHmac(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !SHA256_HEX.test(value)) {
    throw new TenantContextError('the device hash must be 64 lower-case hex digits');
  }
}

/**
 * The statement the offline sync runs before it writes a late receipt and its movements (OD-208):
 * the receipt and cash movement guards then let a `late` row onto a session that is not open. The
 * setting ends with the transaction (or the savepoint it was set in).
 */
export const allowLateMovement: SQL = sql`select set_config('app.late_movement', 'on', true)`;

/**
 * The statement a refund write runs before it lowers what the invoice has paid: invoice_guard()
 * takes the refund it names as written in this transaction, savepoints included.
 */
export const markRefund = (receiptId: string): SQL => {
  assertUuid('receiptId', receiptId);
  return sql`select set_config('app.refund_receipt', ${receiptId}, true)`;
};

/**
 * One statement setting every `app.*` setting for this transaction ('' = unset), and the
 * transaction's time limits (`limits.ts`). It answers whose transaction this is (`acting_role`) and
 * which server connection it runs on (`backend`), for the role check of `runScoped()`.
 */
export function contextSetup(s: AppSettings): SQL {
  return sql`select set_config('app.tenant_id', ${s.tenantId ?? ''}, true),
                    set_config('app.branch_id', ${s.branchId ?? ''}, true),
                    set_config('app.user_id', ${s.userId ?? ''}, true),
                    set_config('app.admin_reason', ${s.adminReason ?? ''}, true),
                    set_config('app.link_token_hash', ${s.linkTokenHash ?? ''}, true),
                    set_config('app.account_id', ${s.accountId ?? ''}, true),
                    set_config('app.device_hmac', ${s.deviceHmac ?? ''}, true),
                    set_config('app.late_movement', '', true),
                    set_config('app.refund_receipt', '', true),
                    set_config('lock_timeout', ${String(LOCK_TIMEOUT_MS)}, true),
                    set_config('statement_timeout', ${String(STATEMENT_TIMEOUT_MS)}, true),
                    set_config('idle_in_transaction_session_timeout',
                               ${String(IDLE_IN_TRANSACTION_MS)}, true),
                    current_user::text as acting_role,
                    concat_ws('/', pg_backend_pid(), pg_postmaster_start_time(),
                              current_database()) as backend`;
}
