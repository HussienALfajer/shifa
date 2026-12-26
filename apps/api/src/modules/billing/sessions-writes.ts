// Writes shared by the cash session services (slice A-06-05), inside their transaction: the next
// version with the `billing.session` signal (ids and the version only), the audit rows (codes and
// ids only: never a name, note or amount), the clinic's first financial posting (a cash movement
// locks the base currency, criterion 3) and the device a session is opened on.
import { auditEvent, billingSetup, cashSession, memberDevice, type Tx } from '@shifa/db';
import { and, eq, isNull } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { signal } from '../realtime/index.ts';
import type { SessionRow } from './sessions-store.ts';
import { billingValues, readSetup } from './settings-store.ts';

export type SessionEvent =
  | 'billing.session_opened'
  | 'billing.session_closed'
  | 'billing.close_approved'
  | 'billing.close_sent_back';

export async function auditSession(
  tx: Tx,
  scope: RequestScope,
  input: {
    requestId: string;
    sessionId: string;
    event: SessionEvent;
    data: Record<string, string | boolean | string[]>;
  },
): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: scope.userId,
    targetId: input.sessionId,
    event: input.event,
    requestId: input.requestId,
    data: input.data,
  });
}

export async function signalSession(tx: Tx, row: SessionRow): Promise<void> {
  await signal(tx, row.tenantId, row.branchId, {
    kind: 'billing.session',
    sessionId: row.id,
    version: row.version,
  });
}

/** Saves the session's changed columns with the next version, and signals it. */
export async function saveSession(
  tx: Tx,
  row: SessionRow,
  at: Date,
  set: Partial<typeof cashSession.$inferInsert>,
): Promise<SessionRow> {
  const [saved] = await tx
    .update(cashSession)
    .set({ ...set, version: row.version + 1, updatedAt: at })
    .where(eq(cashSession.id, row.id))
    .returning();
  if (!saved) throw new Error('cash session not visible in its own clinic');
  await signalSession(tx, saved);
  return saved;
}

/** The first cash movement of the clinic locks the base currency as it stands (criterion 3). */
export async function markFirstPosting(tx: Tx, tenantId: string, at: Date): Promise<void> {
  if ((await readSetup(tx, tenantId))?.firstPostingAt) return;
  const { base } = await billingValues(tx, tenantId);
  await tx.insert(billingSetup).values({ tenantId }).onConflictDoNothing();
  await tx
    .update(billingSetup)
    .set({ firstPostingAt: at, lockedBase: base })
    .where(and(eq(billingSetup.tenantId, tenantId), isNull(billingSetup.firstPostingAt)));
}

/** The label of the registered reception device bound to the session, or null. */
export async function deviceLabelOf(tx: Tx, sessionId: string | null): Promise<string | null> {
  if (sessionId === null) return null;
  const [row] = await tx
    .select({ label: memberDevice.label })
    .from(memberDevice)
    .where(and(eq(memberDevice.sessionId, sessionId), isNull(memberDevice.revokedAt)));
  return row?.label.slice(0, 60) ?? null;
}
