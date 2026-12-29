// What the patient is asked again (spec B-02a criteria 11, 12): a treatment whose terms are not those
// of the offer in force. And the order a plan is read and printed in: by phase, with the choices for
// one place together.
import type { Currency, Discount } from '@shifa/money';
import type { Choice } from './amounts.ts';

export interface Terms {
  readonly serviceId: string;
  readonly recordIds: readonly string[];
  readonly count: number;
  readonly currency: Currency;
  readonly unitPrice: bigint;
  readonly discount: Discount | null;
  readonly choice: Choice | null;
}
const sameDiscount = (a: Discount | null, b: Discount | null) =>
  a?.kind === b?.kind && a?.value === b?.value;
const sameRecords = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/**
 * Whether it is the same treatment on the same terms: which choice is recommended is no term, and its
 * part of a total's discount goes with it as long as they are the same.
 */
export const sameTerms = (a: Terms, b: Terms): boolean =>
  a.serviceId === b.serviceId &&
  a.count === b.count &&
  a.currency === b.currency &&
  a.unitPrice === b.unitPrice &&
  a.choice?.groupId === b.choice?.groupId &&
  sameDiscount(a.discount, b.discount) &&
  sameRecords(a.recordIds, b.recordIds);

export interface Placed {
  readonly phase: number;
  readonly choice: { readonly groupId: string } | null;
}
/** The treatments of a phase as they are read: each alone, or with the other choices of its place. */
export function groupsIn<T extends Placed>(items: readonly T[], phase: number): T[][] {
  const groups: T[][] = [];
  const byChoice = new Map<string, T[]>();
  for (const item of items) {
    if (item.phase !== phase) continue;
    const known = item.choice && byChoice.get(item.choice.groupId);
    if (known) {
      known.push(item);
      continue;
    }
    const group = [item];
    groups.push(group);
    if (item.choice) byChoice.set(item.choice.groupId, group);
  }
  return groups;
}
