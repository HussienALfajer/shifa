// Who sees and sends patients' messages in a branch (spec A-09, Permissions; slice A-09-04).
// `messages.send` acts on what waits for a member, `messages.view` reads how messages stand; both
// by the roles in the message's own branch. A chart the member may not see hides its messages
// ("my patients only"), and without `billing.view` an installment's message does not exist.
import { NotFoundException } from '@nestjs/common';
import { appointment, auditEvent, type Tx } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import type { PermissionCheck, Principal, RequestScope } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { chartsTreatedBy, chartVisibility } from '../patients/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import type { MessageRow } from './engine/ledger.ts';

/** The member behind a request, with what they may do. */
export interface MessagingWho {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

/** The member's role names in `branchId` (clinic-wide ones too). */
export const rolesIn = (principal: Principal, branchId: string | null): string[] =>
  principal.roles
    .filter(
      (r) =>
        r.role !== 'platform_admin' &&
        r.tenantId === principal.tenantId &&
        (r.branchId === null || r.branchId === branchId),
    )
    .map((r) => r.role);

/** A support session reads no name, phone or text of a patient. */
export const isSupport = (who: MessagingWho): boolean => who.principal.support !== undefined;

/** 403 unless the member sends messages in `branchId`. */
export function assertSends(who: MessagingWho, branchId: string): void {
  const reach = who.permissions.rolesGranting(who.principal, 'messages.send', branchId);
  if (reach.here.length > 0) return;
  throw new ApiError(403, reach.elsewhere ? 'branch_not_held' : 'forbidden');
}

const onlyDoctor = (roles: readonly string[]): boolean => roles.every((role) => role === 'doctor');

/**
 * The charts among `ids` whose installments the member may know of: billing's own rule (A-06-04b),
 * so a doctor only those of the patients they treat, whatever "my patients only" is set to.
 */
async function billedCharts(
  tx: Tx,
  who: MessagingWho,
  branchId: string,
  ids: readonly string[],
): Promise<ReadonlySet<string>> {
  const { here } = who.permissions.rolesGranting(who.principal, 'billing.view', branchId);
  if (here.length === 0) return new Set();
  if (isSupport(who) || !onlyDoctor(here)) return new Set(ids);
  return chartsTreatedBy(tx, await memberOfUser(tx, who.scope.userId), ids);
}

/** Those of `rows` that are of no money, or of money the member may know of. */
async function withoutHiddenMoney<
  T extends { patientId: string; branchId: string; event?: string },
>(tx: Tx, who: MessagingWho, rows: readonly T[]): Promise<T[]> {
  const money = rows.filter((r) => r.event === 'installment');
  if (money.length === 0) return [...rows];
  const known = new Map<string, ReadonlySet<string>>();
  for (const branchId of new Set(money.map((r) => r.branchId))) {
    const ids = money.filter((r) => r.branchId === branchId).map((r) => r.patientId);
    known.set(branchId, await billedCharts(tx, who, branchId, ids));
  }
  return rows.filter(
    (r) => r.event !== 'installment' || known.get(r.branchId)?.has(r.patientId) === true,
  );
}

/**
 * Those of one chart's `rows` its reader may know of (the caller checked the chart). A doctor sees
 * no colleague's appointment (OD-155), so neither what was sent of it: of an appointment by whose it
 * is now, of a follow-up by who set it.
 */
export async function readableOf(
  tx: Tx,
  who: MessagingWho,
  rows: readonly MessageRow[],
): Promise<MessageRow[]> {
  const seen = await withoutHiddenMoney(tx, who, rows);
  const roles = who.permissions.rolesGrantingInClinic(who.principal, 'appointments.view');
  if (isSupport(who) || !onlyDoctor(roles)) return seen;
  const me = await memberOfUser(tx, who.scope.userId);
  const ids = [...new Set(seen.map((r) => r.appointmentId).filter((id) => id !== null))];
  const now = await tx
    .select({ id: appointment.id, memberId: appointment.memberId })
    .from(appointment)
    .where(inArray(appointment.id, ids));
  const doctors = new Map(now.map((a) => [a.id, a.memberId]));
  return seen.filter((r) => {
    if (r.event === 'installment') return true;
    return (doctors.get(r.appointmentId ?? '') ?? r.doctorMemberId) === me;
  });
}

/** Who had a message sent, which nothing else keeps: ids and the event's key only. */
export async function auditAsked(
  tx: Tx,
  who: MessagingWho,
  event: 'messaging.sent_again' | 'messaging.follow_up_reminded',
  of: { targetId: string; requestId: string; message: MessageRow },
): Promise<void> {
  const { tenantId, userId: actorId } = who.scope;
  const { targetId, requestId, message } = of;
  const data = { event: message.event, messageId: message.id };
  await tx.insert(auditEvent).values({ tenantId, actorId, targetId, event, requestId, data });
}

/** Whether the member may see messages of `row`: its chart, and money where it is of money. */
export async function visibleTo<T extends { patientId: string; branchId: string; event?: string }>(
  tx: Tx,
  who: MessagingWho,
  rows: readonly T[],
): Promise<T[]> {
  const seen: T[] = [];
  const known = await withoutHiddenMoney(tx, who, rows);
  for (const branchId of new Set(known.map((r) => r.branchId))) {
    const of = known.filter((r) => r.branchId === branchId);
    const { visible } = await chartVisibility(tx, who.scope, rolesIn(who.principal, branchId));
    const charts = await visible(of.map((r) => r.patientId));
    seen.push(...of.filter((r) => charts.has(r.patientId)));
  }
  return seen;
}

/** 404 unless `visibleTo` keeps it. */
export async function assertVisible(
  tx: Tx,
  who: MessagingWho,
  row: { patientId: string; branchId: string; event?: string },
): Promise<void> {
  if ((await visibleTo(tx, who, [row])).length === 0) throw new NotFoundException();
}
