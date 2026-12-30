// An invoice made on the reception device offline (slice A-06-13; spec A-06 criteria 11, 12, 27;
// drawing `A06Invoice` offline; OD-225): the draft opened for a patient of today with the visit's
// doctor and its type's service first, every edit priced by `@shifa/money`'s invoice arithmetic
// (the server's own) from today's stored prices and the rates as last synced, and its issue as an
// `issue_invoice` command: the lines at the stored unit prices, the provisional number and the
// rates seen with their values. The issued invoice's id is the command's id: a payment names it
// (`invoiceRefs`) before the server knows the invoice. Drafts live in the drawer only: the server
// has no offline draft, so one is sent only when issued.
import type { Schemas } from '@shifa/api-client-ts';
import {
  baseTotalOf,
  type Currency,
  type Discount,
  discountFits,
  discountShare,
  equivalentsOf,
  isCurrency,
  type LineAmounts,
  lineAmounts,
  NoRateError,
  type Rates,
  totalsOf,
} from '@shifa/money';
import type { LocalBilling } from '../../offline/local-billing.ts';
import type { LocalDay } from '../../offline/local-day.ts';
import { timeIn } from '../format.ts';
import type { Invoice, InvoiceLineInput } from '../invoice-data.ts';

type Line = Invoice['lines'][number];
type Money = Schemas['Money'];

const money = (currency: string, minor: bigint): Money => ({
  currency: currency as Money['currency'],
  minor: minor.toString(),
});

/** The rates in force as the device keeps them, for `@shifa/money`. */
export function ratesOf(local: Pick<LocalBilling, 'rates'>): Rates {
  const out: Rates = {};
  for (const tile of local.rates.rates) {
    const r = tile.current;
    if (r?.receive && isCurrency(tile.currency)) {
      out[tile.currency] = {
        id: r.id,
        receive: r.receive,
        give: r.give ?? r.receive,
        effectiveAt: new Date(r.effectiveAt),
      };
    }
  }
  return out;
}

export interface DraftTarget {
  /** The draft's own id until it is issued (then the command's). */
  id: string;
  patient: Invoice['patient'];
  doctor: Invoice['doctor'];
  branchId: string;
  appointmentId: string | null;
  /** The visit's type: its service is the first line (gap 8). */
  typeId: string | null;
  at: string;
}

/**
 * Who the draft is for, from today's store: the patient, the doctor and the visit's type. Only the
 * visit that was asked for is charged by it, as on the server: another of the patient's visits may be
 * another doctor's, or have its invoice already. It only names the doctor where none was given.
 */
export function draftTarget(
  t: {
    patientId: string;
    branchId: string;
    doctorMemberId: string | null;
    appointmentId?: string | undefined;
  },
  day: LocalDay,
): DraftTarget | null {
  const patient = day.patients.get(t.patientId);
  const visit = day.appointments.find((a) => a.id === t.appointmentId);
  const memberId =
    t.doctorMemberId ??
    (visit ?? day.appointments.find((a) => a.patientId === t.patientId))?.memberId ??
    null;
  if (!patient || memberId === null) return null;
  return {
    id: crypto.randomUUID(),
    patient: { id: patient.id, displayName: patient.displayName, fileNumber: patient.fileNumber },
    doctor: { memberId, name: day.doctors.find((d) => d.memberId === memberId)?.name ?? null },
    branchId: t.branchId,
    appointmentId: visit?.id ?? null,
    typeId: visit?.typeId ?? null,
    at: new Date().toISOString(),
  };
}

/**
 * The invoice the appointment already has on this device, from the snapshot or issued here offline,
 * the newest first: opened again instead of a second one that would charge the visit twice, as the
 * server does online. The snapshot holds open invoices only; one paid before it is not known here.
 */
export function invoiceOfAppointment(
  appointmentId: string | undefined,
  local: Pick<LocalBilling, 'invoices'> | null,
): Invoice | null {
  if (appointmentId === undefined) return null;
  const its = (local?.invoices ?? []).filter(
    (inv) => inv.appointmentId === appointmentId && inv.state !== 'draft' && inv.state !== 'voided',
  );
  return its.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}

/** A fresh draft in Syrian pounds where the branch takes them, else in its base currency. */
export function draftFor(target: DraftTarget, local: LocalBilling): Invoice {
  const currency = local.context.enabled.includes('SYP') ? 'SYP' : local.context.base;
  const first =
    target.typeId === null
      ? undefined
      : local.services.find((s) => s.appointmentTypeIds.includes(target.typeId ?? ''));
  const empty: Invoice = {
    id: target.id,
    number: null,
    provisionalNumber: null,
    state: 'draft',
    patient: target.patient,
    branchId: target.branchId,
    doctor: target.doctor,
    appointmentId: target.appointmentId,
    currency,
    currencyLocked: false,
    lockReason: null,
    lines: [],
    discount: null,
    discountReasonCode: null,
    totals: {
      subtotal: money(currency, 0n),
      discount: money(currency, 0n),
      total: money(currency, 0n),
      paid: money(currency, 0n),
      balance: money(currency, 0n),
      baseTotal: null,
    },
    equivalents: { items: [], ratesAt: null },
    payments: [],
    plan: null,
    voided: null,
    reductions: [],
    due: money(currency, 0n),
    planName: null,
    replacesId: null,
    openBalanceElsewhere: [],
    patientCredit: local.creditOf(target.patient.id),
    version: 1,
    issuedAt: null,
    issuedByName: null,
    createdAt: target.at,
  };
  if (!first) return empty;
  const input: InvoiceLineInput = {
    serviceId: first.id,
    quantity: 1,
    source: 'appointment_type',
    discount: null,
    labCost: null,
  };
  return priced(empty, { lines: [input] }, local);
}

const discountOf = (d: Schemas['DiscountInput'] | null | undefined): Discount | null =>
  d ? { kind: d.kind, value: d.value } : null;

/** A discount above 100 %, or above what it is taken off (the server's 400 `discount_value`). */
export class DiscountError extends Error {
  override name = 'DiscountError';
}

export interface DraftEdit {
  lines?: InvoiceLineInput[];
  discount?: Schemas['DiscountInput'] | null;
  reasonCode?: Invoice['discountReasonCode'];
  currency?: Currency;
}

/**
 * The draft with its lines, discount or currency changed, priced as the server prices it. A line
 * already on the draft keeps its price (criterion 51); a new one takes today's stored price.
 * Throws `NoRateError` when a currency met has no rate as synced, and `DiscountError` when a
 * discount is more than what it is taken off: the server would refuse the invoice and its payment.
 */
export function priced(inv: Invoice, edit: DraftEdit, local: LocalBilling): Invoice {
  const currency = edit.currency ?? inv.currency;
  const base = local.context.base;
  const rates = ratesOf(local);
  const inputs = edit.lines ?? linesOf(inv);
  const lines: Line[] = [];
  const amounts: LineAmounts[] = [];
  for (const input of inputs) {
    const held = inv.lines.find((l) => l.id === input.id);
    const service = local.services.find((s) => s.id === input.serviceId);
    const unit = held?.unitPrice ?? service?.price;
    if (!unit || !isCurrency(unit.currency)) continue;
    const discount = discountOf(input.discount);
    if (discount && !discountFits(discount, BigInt(unit.minor) * BigInt(input.quantity))) {
      throw new DiscountError();
    }
    const a = lineAmounts(
      {
        unitCurrency: unit.currency,
        unitPriceMinor: BigInt(unit.minor),
        quantity: input.quantity,
        discount,
      },
      currency,
      base,
      rates,
    );
    amounts.push(a);
    lines.push({
      id: held?.id ?? crypto.randomUUID(),
      serviceId: input.serviceId,
      name: held?.name ?? service?.name ?? '',
      source: input.source ?? 'price_list',
      priceSource: held?.priceSource ?? service?.priceSource ?? 'clinic',
      unitPrice: unit,
      quantity: input.quantity,
      discount: discount ? { ...discount, amount: money(unit.currency, a.ownDiscount) } : null,
      converted:
        a.rate === null
          ? null
          : { amount: money(currency, a.rate.converted), rateId: a.rate.id, rate: a.rate.value },
      total: money(currency, a.total),
      labCost: null,
      doctorMemberId: inv.doctor.memberId,
      addedByMemberId: held?.addedByMemberId ?? null,
      teeth: held?.teeth ?? [],
      treatment: held?.treatment ?? null,
    });
  }
  let discount = edit.discount === undefined ? discountOf(inv.discount) : discountOf(edit.discount);
  if (edit.discount === undefined && discount?.kind === 'amount' && currency !== inv.currency) {
    // An amount held in the old currency follows the invoice to the new one, as on the server.
    const held = {
      unitCurrency: inv.currency,
      unitPriceMinor: BigInt(discount.value),
      quantity: 1,
      discount: null,
    };
    const moved = lineAmounts(held, currency, base, rates).total;
    discount = { kind: 'amount', value: moved.toString() };
  }
  const afterLines = amounts.reduce((sum, a) => sum + a.total, 0n);
  if (discount && !discountFits(discount, afterLines)) throw new DiscountError();
  const totals = totalsOf(amounts, discount);
  const baseTotal = baseTotalOf(base, rates, currency, totals.total);
  const eq = equivalentsOf(
    base,
    rates,
    currency,
    totals.total,
    local.context.enabled.filter(isCurrency),
  );
  return {
    ...inv,
    currency,
    lines,
    discount: discount ? { ...discount, amount: money(currency, totals.invoiceDiscount) } : null,
    discountReasonCode: edit.reasonCode === undefined ? inv.discountReasonCode : edit.reasonCode,
    totals: {
      subtotal: money(currency, totals.subtotal),
      discount: money(currency, totals.discount),
      total: money(currency, totals.total),
      paid: money(currency, 0n),
      balance: money(currency, totals.total),
      baseTotal: baseTotal === null ? null : money(base, baseTotal.minor),
    },
    due: money(currency, totals.total),
    equivalents: {
      items: eq.items.map((m) => money(m.currency, m.minor)),
      ratesAt: eq.ratesAt?.toISOString() ?? null,
    },
    version: inv.version + 1,
  };
}

/** The largest share the draft's discounts take, in percent (criterion 12). */
export function shareOf(inv: Invoice, local: LocalBilling): string {
  const base = local.context.base;
  const rates = ratesOf(local);
  const amounts = inv.lines.map((l) =>
    lineAmounts(
      {
        unitCurrency: l.unitPrice.currency,
        unitPriceMinor: BigInt(l.unitPrice.minor),
        quantity: l.quantity,
        discount: discountOf(l.discount),
      },
      inv.currency,
      base,
      rates,
    ),
  );
  return discountShare(amounts, discountOf(inv.discount)).toString();
}

/** The draft's lines as the drawer edits them. */
export function linesOf(inv: Invoice): InvoiceLineInput[] {
  return inv.lines.map((l) => ({
    id: l.id,
    serviceId: l.serviceId,
    quantity: l.quantity,
    source: l.source,
    discount: l.discount === null ? null : { kind: l.discount.kind, value: l.discount.value },
    labCost: null,
  }));
}

/** The draft issued on the device: its id is the command's, its number provisional. */
export function issuedOf(inv: Invoice, commandId: string, number: number, at: string): Invoice {
  return {
    ...inv,
    id: commandId,
    state: 'issued',
    provisionalNumber: number,
    currencyLocked: false,
    issuedAt: at,
    issuedByName: null,
  };
}

/** The `issue_invoice` command's payload. */
export function issuePayload(
  inv: Invoice,
  number: number,
  ratesSeen: Schemas['OfflineRateSeen'][],
): Schemas['OfflineCommandPayload'] {
  return {
    branchId: inv.branchId,
    patientRef: inv.patient.id,
    doctorMemberId: inv.doctor.memberId,
    appointmentId: inv.appointmentId,
    lines: inv.lines.map((l) => ({
      serviceId: l.serviceId,
      quantity: l.quantity,
      unitPrice: l.unitPrice.minor,
      ...(l.discount === null
        ? {}
        : { discount: { kind: l.discount.kind, value: l.discount.value } }),
    })),
    ...(inv.discount === null
      ? {}
      : { discount: { kind: inv.discount.kind, value: inv.discount.value } }),
    ...(inv.discountReasonCode === null ? {} : { discountReasonCode: inv.discountReasonCode }),
    currency: inv.currency,
    provisionalNumber: number,
    ratesSeen,
  };
}

/** «09:05»: the time of the rates the device sells at (the first rate in force as synced). */
export function ratesTime(local: Pick<LocalBilling, 'rates'> | null, zone: string): string {
  const first = local?.rates.rates.find((t) => t.current !== null)?.current ?? null;
  return first === null ? '' : timeIn(first.effectiveAt, zone);
}

export { NoRateError };
