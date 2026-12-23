// The only way product modules reach tenant data (A-01b criterion 8): withTenant() with the
// tenant, branch and person of a scope the guard issued (@CurrentScope()) or a verified link
// (linkScope()). Anything else throws before any SQL is sent.
import { Inject, Injectable } from '@nestjs/common';
import { auditEvent, CHART_READ_EVENTS, type ShifaDb, type Tx } from '@shifa/db';
import { SHIFA_DB } from '../platform/database.module.ts';
import { isIssuedScope, type RequestScope } from './scope.ts';

export class ScopeBindingError extends Error {
  override name = 'ScopeBindingError';
  constructor() {
    super('withTenant() needs the scope the guard checked');
  }
}

/** withTenant() on `db` with an issued scope only (TenantDb, and the auth path's link reads). */
export function withScope<T>(
  db: ShifaDb,
  scope: RequestScope,
  fn: (tx: Tx) => Promise<T>,
  { snapshot = false }: { snapshot?: boolean } = {},
): Promise<T> {
  if (!isIssuedScope(scope)) return Promise.reject(new ScopeBindingError());
  return db.withTenant(
    {
      tenantId: scope.tenantId,
      ...(scope.branchId === null ? {} : { branchId: scope.branchId }),
      userId: scope.userId,
      // A support session's scope: the second wall behind the guard (A-02 criterion 12).
      ...(scope.readOnly === true ? { readOnly: true } : {}),
      ...(snapshot ? { snapshot: true } : {}),
    },
    fn,
  );
}

/**
 * The only events `recordRead()` writes: the audit of a read, which a support session's READ ONLY
 * transaction cannot hold (A-03-07: `patient.chart_viewed`, spec A-03 criterion 18; A-07-02: the
 * clinical reads, spec A-07 criterion 28).
 */
export const READ_AUDIT_EVENTS = CHART_READ_EVENTS;
export type ReadAuditEvent = (typeof READ_AUDIT_EVENTS)[number];

export interface ReadAudit {
  event: ReadAuditEvent;
  targetId: string;
  requestId: string;
  data: Record<string, string | boolean | null | readonly string[]>;
}

@Injectable()
export class TenantDb {
  constructor(@Inject(SHIFA_DB) private readonly db: ShifaDb) {}

  run<T>(scope: RequestScope, fn: (tx: Tx) => Promise<T>): Promise<T> {
    return withScope(this.db, scope, fn);
  }

  /**
   * `run()` in one snapshot (REPEATABLE READ): for a read built from several statements whose
   * parts must agree, such as a queue card's version and its entries (a write committing between
   * them otherwise gives a version newer than the entries, and a client holding it ignores that
   * write's signal). Reads only: a write meeting a concurrent update fails with 40001.
   */
  read<T>(scope: RequestScope, fn: (tx: Tx) => Promise<T>): Promise<T> {
    return withScope(this.db, scope, fn, { snapshot: true });
  }

  /**
   * One read-audit row in the scope's clinic, actor the scope's person, in its own transaction,
   * which is not READ ONLY even for a support scope: the audit of a read is not the read's work
   * (ADR-0050, as the guard's `support.request` row). Only READ_AUDIT_EVENTS, into `audit_event`
   * (append-only for every role). Other scopes write their read row in the read's transaction.
   */
  recordRead(scope: RequestScope, row: ReadAudit): Promise<void> {
    if (!isIssuedScope(scope)) return Promise.reject(new ScopeBindingError());
    if (!(READ_AUDIT_EVENTS as readonly string[]).includes(row.event)) {
      return Promise.reject(new Error('not a read-audit event'));
    }
    return this.db.withTenant(
      {
        tenantId: scope.tenantId,
        ...(scope.branchId === null ? {} : { branchId: scope.branchId }),
        userId: scope.userId,
      },
      async (tx) => {
        await tx.insert(auditEvent).values({
          tenantId: scope.tenantId,
          actorId: scope.userId,
          targetId: row.targetId,
          event: row.event,
          requestId: row.requestId,
          data: row.data,
        });
      },
    );
  }
}
