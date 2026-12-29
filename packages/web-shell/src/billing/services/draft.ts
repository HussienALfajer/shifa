// «الأسعار والخدمات»'s form draft (slice A-06-10 checkpoint 3; `A06PriceList`; gaps 47–51;
// OD-211): prices typed in major units (Arabic-Indic digits accepted) and sent in minor units with
// `@shifa/money`, never floats; an edit sends only what changed; a currency changed asks for the
// price again (gap 50); an inactive service sends no types (OD-211: deactivation unlinks them).
import { type Currency, Decimal, dec, MINOR_DIGITS } from '@shifa/money';
import { parseAmount } from '../format.ts';
import type { Service } from '../setup-data.ts';

export interface ServiceDraft {
  name: string;
  code: string;
  currency: Currency;
  /** The price as typed, in major units. */
  price: string;
  /** Branches with a price of their own, and that price as typed. */
  branchOn: Record<string, boolean>;
  branchPrice: Record<string, string>;
  typeIds: string[];
  active: boolean;
}

export type ServiceField = 'name' | 'code' | 'price' | 'branchPrices' | 'types';

/** Minor units as a major-unit text with the currency's decimals (`150000` → `1500.00`). */
export function majorText(minor: string, currency: Currency): string {
  const digits = MINOR_DIGITS[currency];
  return dec(minor).dividedBy(new Decimal(10).pow(digits)).toFixed(digits);
}

/** A typed amount in minor units, or null when it is not a price (negative, too precise). */
export function toMinor(text: string, currency: Currency): string | null {
  const parsed = parseAmount(text);
  if (parsed === null) return null;
  const minor = dec(parsed).times(new Decimal(10).pow(MINOR_DIGITS[currency]));
  if (minor.isNegative() || !minor.isInteger()) return null;
  return minor.toFixed(0);
}

export function newDraft(currency: Currency): ServiceDraft {
  return {
    name: '',
    code: '',
    currency,
    price: '',
    branchOn: {},
    branchPrice: {},
    typeIds: [],
    active: true,
  };
}

export function draftOf(s: Service): ServiceDraft {
  return {
    name: s.name,
    code: s.code ?? '',
    currency: s.currency,
    price: s.price === null ? '' : majorText(s.price.minor, s.currency),
    branchOn: Object.fromEntries(s.branchPrices.map((b) => [b.branchId, true])),
    branchPrice: Object.fromEntries(
      s.branchPrices.map((b) => [b.branchId, majorText(b.price.minor, s.currency)]),
    ),
    typeIds: [...s.appointmentTypeIds],
    active: s.active,
  };
}

interface BranchPrice {
  branchId: string;
  price: { currency: Currency; minor: string };
}

/** Null: a treatment that was not priced yet, and is not now. */
interface Checked {
  price: string | null;
  branchPrices: BranchPrice[];
}

/** The draft checked: the minor amounts, or the fields that are wrong. */
export function checked(
  d: ServiceDraft,
  read: Service | null,
): Checked | Map<ServiceField, string> {
  const wrong = new Map<ServiceField, string>();
  if (d.name.trim() === '') wrong.set('name', 'nameRequired');
  const price = toMinor(d.price, d.currency);
  const unpriced = read?.price === null && d.price.trim() === '';
  if (price === null && !unpriced) wrong.set('price', 'priceInvalid');
  else if (read !== null && d.currency !== read.currency && price === read.price?.minor) {
    wrong.set('price', 'priceRequired');
  }
  const branchPrices: BranchPrice[] = [];
  for (const [branchId, on] of Object.entries(d.branchOn)) {
    if (!on) continue;
    const minor = toMinor(d.branchPrice[branchId] ?? '', d.currency);
    if (minor === null) wrong.set('branchPrices', 'priceInvalid');
    else branchPrices.push({ branchId, price: { currency: d.currency, minor } });
  }
  if (wrong.size > 0) return wrong;
  return { price: unpriced ? null : price, branchPrices };
}

const sameBranches = (a: BranchPrice[], b: Service['branchPrices']) =>
  a.length === b.length &&
  a.every((x) =>
    b.some(
      (y) =>
        y.branchId === x.branchId &&
        y.price.minor === x.price.minor &&
        y.price.currency === x.price.currency,
    ),
  );

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/** POST /billing/services. */
export function createBody(d: ServiceDraft, ok: Checked) {
  const code = d.code.trim();
  return {
    name: d.name.trim(),
    ...(code === '' ? {} : { code }),
    currency: d.currency,
    price: ok.price ?? '0',
    branchPrices: ok.branchPrices,
    appointmentTypeIds: d.active ? d.typeIds : [],
    active: d.active,
  };
}

/** PUT /billing/services/:id: only what changed, with the version read. */
export function updateBody(
  d: ServiceDraft,
  read: Service,
  ok: Checked,
) {
  const code = d.code.trim();
  return {
    expectVersion: read.version,
    ...(d.name.trim() === read.name ? {} : { name: d.name.trim() }),
    ...(code === (read.code ?? '') ? {} : { code: code === '' ? null : code }),
    ...(d.currency === read.currency ? {} : { currency: d.currency }),
    ...(ok.price === null || (ok.price === read.price?.minor && d.currency === read.currency)
      ? {}
      : { price: ok.price }),
    ...(sameBranches(ok.branchPrices, read.branchPrices) ? {} : { branchPrices: ok.branchPrices }),
    ...(!d.active || sameIds(d.typeIds, read.appointmentTypeIds)
      ? {}
      : { appointmentTypeIds: d.typeIds }),
    ...(d.active === read.active ? {} : { active: d.active }),
  };
}

/** The price or the currency differs from what was read: a new price for new invoices. */
export const newPrice = (d: ServiceDraft, read: Service | null) =>
  read !== null &&
  (d.currency !== read.currency || toMinor(d.price, d.currency) !== (read.price?.minor ?? null));
