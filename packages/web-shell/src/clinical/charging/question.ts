// What the dentist is asked about work that nothing names a charge for (slice B-02-08; spec B-02b
// criteria 5–7), apart from React: which questions its options make, and what the answers are sent as.
import type { Schemas } from '@shifa/api-client-ts';
import type { Area } from '@shifa/dental-chart';
import { countOf, type PlannedUnit } from '@shifa/dental-plans';
import type { ToothCharge } from '../teeth/command.ts';

export type Option = Schemas['ToothChargeOption'];
export type Treatment = Schemas['PlanTreatment'];

/** How many units were done; or what the work is, one of `options`, another of the list, or free. */
export type Step =
  | { readonly kind: 'units'; readonly option: Option }
  | { readonly kind: 'pick'; readonly options: readonly Option[] };

const isPlanned = (o: Option) => o.planItemId !== null;
/** Its work is no other treatment's: only how much of it was done is asked. */
function isOfUnits(option: Option, all: readonly Option[]): boolean {
  if (!isPlanned(option) || option.count === option.planned) return false;
  const teeth = new Set(option.teeth);
  return !all.some((o) => o !== option && isPlanned(o) && o.teeth.some((t) => teeth.has(t)));
}

export function stepsOf(treatments: readonly Option[]): Step[] {
  const units = treatments.filter((o) => isOfUnits(o, treatments));
  const rest = treatments.filter((o) => !units.includes(o));
  return [
    ...units.map((option) => ({ kind: 'units', option }) as const),
    ...(rest.length > 0 || units.length === 0 ? [{ kind: 'pick', options: rest } as const] : []),
  ];
}

export const keyOf = (o: Pick<Option, 'planItemId' | 'serviceId'>) => o.planItemId ?? o.serviceId;
export const chargeOf = (option: Option, count = option.count): ToothCharge =>
  option.planItemId === null
    ? { serviceId: option.serviceId, count }
    : { planItemId: option.planItemId, count };

/** Where the work was done, as far as it is said. */
export interface Place {
  readonly teeth: readonly number[];
  readonly area: Area | null;
}
/** As the units a treatment of the list is counted on: its teeth, or its area. */
function unitsAt({ teeth, area }: Place): PlannedUnit[] {
  const values = { item: 'filling', detail: null } as const;
  if (teeth.length === 0) return [{ tooth: null, area, values }];
  return teeth.map((tooth) => ({ tooth, area: null, values }));
}
/** A treatment of the list as one more option. Where the work does not say how many it makes, the
 * count is the server's, and no amount is guessed. */
export function listed({ serviceId, name, price, dental }: Treatment, place: Place) {
  const count = countOf(dental.per, unitsAt(place));
  const amount =
    price && count > 0
      ? { currency: price.currency, minor: String(BigInt(price.minor) * BigInt(count)) }
      : undefined;
  return {
    key: serviceId,
    name,
    amount,
    count,
    charge: count === 0 ? { serviceId } : { serviceId, count },
  };
}

type Money = NonNullable<Option['amount']>;
/** `units` of it at its own price; undefined: the discount on them is the server's to work out. */
export function amountOf({ unitPrice, amount, count }: Option, units: number): Money | undefined {
  if (unitPrice === undefined || amount === undefined) return undefined;
  if (units === count) return amount;
  const each = BigInt(unitPrice.minor);
  if (each * BigInt(count) !== BigInt(amount.minor)) return undefined;
  return { currency: unitPrice.currency, minor: String(each * BigInt(units)) };
}
/** What `units` of it puts on the visit's account: under an agreement, those above it alone. */
export function addedBy(option: Option, units: number): { units: number; amount?: Money } {
  const added = option.inAgreement ? Math.max(units - (option.planned ?? 0), 0) : units;
  const amount = amountOf(option, added);
  return amount === undefined ? { units: added } : { units: added, amount };
}

// The service chosen last comes first, on this device: ids of the clinic's own list, of no patient.
const lastKey = (branchId: string) => `shifa.charged-last.${branchId}`;
const LAST_MAX = 60;
export function lastChosen(branchId: string): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(lastKey(branchId)) ?? '[]');
    return Array.isArray(kept) ? kept.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}
export function keepChosen(branchId: string, serviceId: string): void {
  try {
    const rest = lastChosen(branchId).filter((id) => id !== serviceId);
    localStorage.setItem(
      lastKey(branchId),
      JSON.stringify([serviceId, ...rest].slice(0, LAST_MAX)),
    );
  } catch {
    // A device that keeps nothing: the list stays in the server's order.
  }
}
/** Those of a plan first, as they came; then the list, the last chosen first. */
export function inOrder(options: readonly Option[], last: readonly string[]): Option[] {
  const rank = (o: Option) => {
    const at = last.indexOf(o.serviceId);
    return at === -1 ? last.length : at;
  };
  return [
    ...options.filter(isPlanned),
    ...options.filter((o) => !isPlanned(o)).toSorted((a, b) => rank(a) - rank(b)),
  ];
}
