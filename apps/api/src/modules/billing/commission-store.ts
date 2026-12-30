// Reads of doctors' commission rules (spec A-06 criteria 29, 53; A-06-01 gaps 59–62; slice
// A-06-07): the members holding a doctor role (in any branch or clinic-wide), the day each joined
// in the clinic's zone, their rules newest first, the rule in force today, and, while none is,
// what was collected on their invoices since they joined (allocations net of refunds, per
// currency); and the last month whose statement is approved, before which no rule may start
// (OD-318). Names come only in the owner's response bodies.
import type { CommissionDoctor, CommissionRule, Money } from '@shifa/contracts';
import {
  branch,
  commissionRule,
  doctorStatement,
  invoice,
  invoiceLine,
  membership,
  paymentAllocation,
  receipt,
  roleAssignment,
  type Tx,
} from '@shifa/db';
import { and, asc, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import { DEFAULT_TIME_ZONE, dayBounds, wallClockOf } from '../scheduling/index.ts';
import { decimalText, money, userNames } from './invoices-store.ts';

/**
 * The clinic's zone for commission dates. Every branch of a Syrian clinic is on Damascus time;
 * branches carry their own zone but rules are clinic-wide.
 */
export const COMMISSION_ZONE = DEFAULT_TIME_ZONE;

export type RuleRow = typeof commissionRule.$inferSelect;

export interface DoctorRow {
  memberId: string;
  name: string;
  joinedAt: string;
  branchNames: string[];
}

/** Active members holding a doctor role, by name; `only` narrows to those ids. */
export async function doctorRows(tx: Tx, only?: readonly string[]): Promise<DoctorRow[]> {
  const roles = await tx
    .select({
      memberId: roleAssignment.membershipId,
      branchId: roleAssignment.branchId,
      name: membership.displayName,
      createdAt: membership.createdAt,
    })
    .from(roleAssignment)
    .innerJoin(membership, eq(membership.id, roleAssignment.membershipId))
    .where(
      and(
        eq(roleAssignment.role, 'doctor'),
        eq(membership.status, 'active'),
        only ? inArray(membership.id, [...only]) : undefined,
      ),
    )
    .orderBy(asc(membership.displayName), asc(membership.id));
  const branches = await tx
    .select({ id: branch.id, name: branch.name })
    .from(branch)
    .where(isNull(branch.archivedAt))
    .orderBy(asc(branch.createdAt), asc(branch.id));
  const byId = new Map<string, DoctorRow>();
  const wide = new Set<string>();
  const held = new Map<string, Set<string>>();
  for (const r of roles) {
    if (!byId.has(r.memberId)) {
      byId.set(r.memberId, {
        memberId: r.memberId,
        name: r.name,
        joinedAt: wallClockOf(r.createdAt, COMMISSION_ZONE).date,
        branchNames: [],
      });
    }
    if (r.branchId === null) wide.add(r.memberId);
    else held.set(r.memberId, (held.get(r.memberId) ?? new Set()).add(r.branchId));
  }
  for (const d of byId.values()) {
    const mine = held.get(d.memberId);
    d.branchNames = branches
      .filter((b) => wide.has(d.memberId) || mine?.has(b.id))
      .map((b) => b.name);
  }
  return [...byId.values()];
}

/** True when member `id` exists in the clinic (any status). */
export async function memberExists(tx: Tx, id: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: membership.id })
    .from(membership)
    .where(eq(membership.id, id));
  return row !== undefined;
}

export function rulesOf(tx: Tx, memberIds: readonly string[]): Promise<RuleRow[]> {
  if (memberIds.length === 0) return Promise.resolve([]);
  return tx
    .select()
    .from(commissionRule)
    .where(inArray(commissionRule.memberId, [...memberIds]))
    .orderBy(desc(commissionRule.effectiveFrom));
}

/** The last month of each member whose statement is approved (`2026-11`), by member id. */
async function approvedMonths(tx: Tx, memberIds: readonly string[]): Promise<Map<string, string>> {
  if (memberIds.length === 0) return new Map();
  const rows = await tx
    .select({
      memberId: doctorStatement.memberId,
      month: sql<string>`max(${doctorStatement.month})`,
    })
    .from(doctorStatement)
    .where(inArray(doctorStatement.memberId, [...memberIds]))
    .groupBy(doctorStatement.memberId);
  return new Map(rows.map((r) => [r.memberId, r.month]));
}

/** The first day of the month after `2026-11`. */
function dayAfterMonth(month: string): string {
  const [y = 0, m = 1] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
}

/** The first day a rule may start on: joining, or the day after the last approved month (OD-318). */
const earliestOf = (joinedAt: string, approvedThrough: string | null): string => {
  const open = approvedThrough === null ? joinedAt : dayAfterMonth(approvedThrough);
  return open > joinedAt ? open : joinedAt;
};

export async function earliestRuleDay(tx: Tx, d: DoctorRow): Promise<string> {
  return earliestOf(d.joinedAt, (await approvedMonths(tx, [d.memberId])).get(d.memberId) ?? null);
}

/** What was collected for the member since `joinedAt`, net of refunds, per currency. */
async function collectedSince(tx: Tx, memberId: string, joinedAt: string): Promise<Money[]> {
  const rows = await tx
    .select({
      currency: invoice.currency,
      total: sql<string>`sum(${paymentAllocation.amountMinor})`,
    })
    .from(paymentAllocation)
    .innerJoin(invoice, eq(invoice.id, paymentAllocation.invoiceId))
    .innerJoin(invoiceLine, eq(invoiceLine.id, paymentAllocation.invoiceLineId))
    .innerJoin(receipt, eq(receipt.id, paymentAllocation.receiptId))
    .where(
      and(
        sql`coalesce(${paymentAllocation.doctorMemberId}, ${invoiceLine.doctorMemberId}) = ${memberId}`,
        gte(receipt.createdAt, dayBounds(joinedAt, COMMISSION_ZONE).start),
      ),
    )
    .groupBy(invoice.currency)
    .orderBy(asc(invoice.currency));
  return rows.flatMap((r) => {
    const total = BigInt(r.total);
    return total === 0n ? [] : [money(r.currency, total)];
  });
}

export function ruleWire(r: RuleRow, names: ReadonlyMap<string, string>): CommissionRule {
  return {
    pct: decimalText(r.pct),
    effectiveFrom: r.effectiveFrom,
    lab: r.labMode,
    labPct: r.labPct === null ? null : decimalText(r.labPct),
    byName: names.get(r.createdBy) ?? null,
    at: r.createdAt.toISOString(),
  };
}

/** The contract's doctors with their rules, `today` in the clinic's zone. */
export async function doctorsView(
  tx: Tx,
  doctors: readonly DoctorRow[],
  today: string,
): Promise<CommissionDoctor[]> {
  const ids = doctors.map((d) => d.memberId);
  const rules = await rulesOf(tx, ids);
  const approved = await approvedMonths(tx, ids);
  const names = await userNames(
    tx,
    rules.map((r) => r.createdBy),
  );
  const out: CommissionDoctor[] = [];
  for (const d of doctors) {
    const mine = rules.filter((r) => r.memberId === d.memberId);
    const current = mine.find((r) => r.effectiveFrom <= today) ?? null;
    const approvedThrough = approved.get(d.memberId) ?? null;
    out.push({
      memberId: d.memberId,
      name: d.name,
      // No per-doctor specialty is kept yet (the clinic's specialty pack is clinic-wide).
      specialty: null,
      branchNames: d.branchNames,
      joinedAt: d.joinedAt,
      current: current ? ruleWire(current, names) : null,
      history: mine.map((r) => ruleWire(r, names)),
      approvedThrough,
      earliestFrom: earliestOf(d.joinedAt, approvedThrough),
      collectedSinceJoin: current ? [] : await collectedSince(tx, d.memberId, d.joinedAt),
    });
  }
  return out;
}
