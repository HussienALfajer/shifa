import type { Pool } from 'pg';
import { assertUuid, contextSetup } from './context.ts';
import { runScoped, type Tx } from './transaction.ts';

export { TenantContextError } from './context.ts';

export interface TenantContext {
  tenantId: string;
  branchId?: string;
  userId: string;
  /**
   * Open the transaction READ ONLY (A-02-05: a super admin's support session reads the clinic as
   * its owner, and the database refuses every write, the second wall behind the guard).
   */
  readOnly?: boolean;
  /**
   * Open the transaction REPEATABLE READ: every statement sees the one snapshot taken at the
   * first, so a read built from several statements never mixes in a write that committed between
   * them (the queue board's card version against its entries). For reads: a write in it that
   * meets a concurrent update fails with 40001.
   */
  snapshot?: boolean;
}

/**
 * Runs `fn` in one transaction whose RLS context is this tenant (ADR-0004, ADR-0005).
 * The settings are transaction-local (`set_config(..., true)`), so they vanish at COMMIT or
 * ROLLBACK and never leak to the next user of the pooled connection. A throw rolls back.
 */
export async function runWithTenant<T>(
  pool: Pool,
  ctx: TenantContext,
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  assertUuid('tenantId', ctx.tenantId);
  if (ctx.branchId !== undefined) assertUuid('branchId', ctx.branchId);
  assertUuid('userId', ctx.userId);
  const setup = contextSetup({
    tenantId: ctx.tenantId,
    branchId: ctx.branchId,
    userId: ctx.userId,
  });
  return runScoped(pool, 'shifa_app', setup, fn, {
    readOnly: ctx.readOnly === true,
    snapshot: ctx.snapshot === true,
  });
}
