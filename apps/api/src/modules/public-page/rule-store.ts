// The online rules' rows (spec A-11a criterion 14): what a doctor's schedule in a branch offers
// online. No row is «off» with the defaults. Read in the caller's transaction.
import { ONLINE_RULES } from '@shifa/contracts';
import { onlineRule, type Tx } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import type { OfferedType } from '../scheduling/index.ts';

export type RuleRow = typeof onlineRule.$inferSelect;

export interface Rule {
  on: boolean;
  typeIds: string[];
  daysAhead: number;
  noticeHours: number;
  maxPerShift: number | null;
  deadlineHours: number;
  approval: boolean;
  version: number;
}

export async function rulesOf(
  tx: Tx,
  scheduleIds: readonly string[],
): Promise<Map<string, RuleRow>> {
  if (scheduleIds.length === 0) return new Map();
  const rows = await tx
    .select()
    .from(onlineRule)
    .where(inArray(onlineRule.scheduleId, [...scheduleIds]));
  return new Map(rows.map((r) => [r.scheduleId, r]));
}

/** The rule as it holds now: a type the doctor stopped offering is no longer among its types. */
export function ruleOf(row: RuleRow | undefined, offered: readonly OfferedType[]): Rule {
  return {
    on: row?.enabled ?? false,
    typeIds: (row?.typeIds ?? []).filter((id) => offered.some((t) => t.id === id)),
    daysAhead: row?.daysAhead ?? ONLINE_RULES.daysAhead,
    noticeHours: row?.noticeHours ?? ONLINE_RULES.noticeHours,
    maxPerShift: row?.maxPerShift ?? null,
    deadlineHours: row?.deadlineHours ?? ONLINE_RULES.deadlineHours,
    approval: row?.approval ?? false,
    version: row?.version ?? 0,
  };
}

/** Bookable online: turned on, with a type left to book. */
export const takesOnline = (rule: Rule): boolean => rule.on && rule.typeIds.length > 0;
