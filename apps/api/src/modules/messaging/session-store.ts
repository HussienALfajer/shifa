// The clinic's WhatsApp row in the caller's transaction (slice A-09-02): read, written with its
// version, and told to the clinic's owners on their own channels. Reads name columns that hold a
// number only for the owner's masked view, the poster and the papers.
import {
  type AuditEventName,
  auditEvent,
  membership,
  messagingDaily,
  messagingStop,
  platformWhatsapp,
  roleAssignment,
  type Tx,
  whatsappSession,
} from '@shifa/db';
import { and, eq, sql } from 'drizzle-orm';
import { NO_PERSON } from '../../access/index.ts';
import { memberSignal } from '../realtime/index.ts';
import { damascusDay } from '../usage/index.ts';

export type SessionRow = typeof whatsappSession.$inferSelect;
export type SessionSet = Partial<Omit<SessionRow, 'tenantId' | 'version' | 'updatedAt'>>;

/** The clinic's row (RLS keeps it to one), locked with `lock`; null before the first link. */
export async function sessionRow(tx: Tx, { lock = false } = {}): Promise<SessionRow | null> {
  const query = tx.select().from(whatsappSession);
  const [row] = await (lock ? query.for('update') : query);
  return row ?? null;
}

/** Writes `set`; with `told`, a new version and a signal to every owner. */
export async function saveSession(
  tx: Tx,
  row: SessionRow,
  set: SessionSet,
  { told = true } = {},
): Promise<SessionRow> {
  const [saved] = await tx
    .update(whatsappSession)
    .set({
      ...set,
      ...(told ? { version: sql`${whatsappSession.version} + 1` } : {}),
      updatedAt: new Date(),
    })
    .where(eq(whatsappSession.tenantId, row.tenantId))
    .returning();
  if (!saved) throw new Error('whatsapp session not written');
  if (told) await tellOwners(tx, saved);
  return saved;
}

/** The clinic's active owners read their page again (a trial message moved, or the row did). */
export async function tellOwners(
  tx: Tx,
  row: Pick<SessionRow, 'tenantId' | 'version'>,
): Promise<void> {
  const owners = await tx
    .selectDistinct({ id: membership.id })
    .from(membership)
    .innerJoin(
      roleAssignment,
      and(
        eq(roleAssignment.tenantId, membership.tenantId),
        eq(roleAssignment.membershipId, membership.id),
      ),
    )
    .where(and(eq(membership.status, 'active'), eq(roleAssignment.role, 'owner')));
  await memberSignal(
    tx,
    row.tenantId,
    owners.map((o) => o.id),
    { kind: 'messaging.whatsapp', version: row.version },
  );
}

/** One audit row; the gateway's own events have no actor. */
export async function auditWhatsApp(
  tx: Tx,
  of: { tenantId: string; userId: string; requestId: string },
  event: Extract<AuditEventName, `whatsapp.${string}`>,
  data: Record<string, string | number | boolean | null> = {},
): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId: of.tenantId,
    actorId: of.userId === NO_PERSON ? null : of.userId,
    targetId: of.tenantId,
    event,
    requestId: of.requestId,
    data,
  });
}

/** Adds to a counter of today (Damascus). */
export async function countToday(
  tx: Tx,
  tenantId: string,
  what: 'sent' | 'failed' | 'warnings' | 'hidden',
  now: Date,
): Promise<void> {
  await tx
    .insert(messagingDaily)
    .values({ tenantId, day: damascusDay(now), [what]: 1 })
    .onConflictDoUpdate({
      target: [messagingDaily.tenantId, messagingDaily.day],
      set: { [what]: sql`${messagingDaily[what]} + 1` },
    });
}

export interface PlatformStop {
  kind: 'platform' | 'platform_all';
  note: string | null;
  at: Date;
}

/** The super admin's stop of this clinic, or of every clinic; null when neither stands. */
export async function platformStop(tx: Tx): Promise<PlatformStop | null> {
  const [own] = await tx.select().from(messagingStop);
  if (own?.stopped === true) return { kind: 'platform', note: own.reason, at: own.changedAt };
  const [all] = await tx
    .select({
      stopped: platformWhatsapp.stoppedAll,
      note: platformWhatsapp.stopReason,
      at: platformWhatsapp.stopChangedAt,
    })
    .from(platformWhatsapp);
  if (all?.stopped !== true) return null;
  return { kind: 'platform_all', note: all.note, at: all.at ?? new Date(0) };
}
