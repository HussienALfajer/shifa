// What the dentist is asked about work that nothing names a charge for (slice B-02-08; spec B-02b
// criteria 5–7), apart from React: which questions its options make, and what the answers are sent as.
import type { Schemas } from '@shifa/api-client-ts';
import { countOf } from '@shifa/dental-plans';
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

/** The teeth of the work, as the units a treatment of the list is counted on. */
const bare = (teeth: readonly number[]) =>
  teeth.map((tooth) => ({ tooth, area: null, values: { item: 'filling', detail: null } as const }));
/** A treatment of the list as one more option; its count is the server's where the teeth do not say. */
export function listed({ serviceId, name, price, dental }: Treatment, teeth: readonly number[]) {
  const count = countOf(dental.per, bare(teeth));
  const amount = price && {
    currency: price.currency,
    minor: String(BigInt(price.minor) * BigInt(Math.max(count, 1))),
  };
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
const LAST = 'shifa.charged-last';
const LAST_MAX = 60;
export function lastChosen(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(LAST) ?? '[]');
    return Array.isArray(kept) ? kept.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}
export function keepChosen(serviceId: string): void {
  try {
    const rest = lastChosen().filter((id) => id !== serviceId);
    localStorage.setItem(LAST, JSON.stringify([serviceId, ...rest].slice(0, LAST_MAX)));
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
