// The services of a visit (spec A-07 criteria 17, 36; OD-187, OD-235; slice A-07-06), for the
// clinical module inside its transaction, on a visit it locked and whose doctor it checked:
// * `visitLines`: the lines of the visit's invoices that are not voided, reception's too, which
//   signing copies (A-07-07); `visitLineViews`: those, or a signed visit's copy, as a member sees
//   them, a price only for one whose `billing.view` reaches the invoice;
// * `addVisitService`: a line of the visit's draft at the price list's price, never one the doctor
//   names; the draft is opened when there is none, with the type's service first as the drawer
//   does, or without it when an earlier invoice of the visit holds it already;
// * `removeVisitService`: a line the visit's doctor added, while its invoice is a draft.
// Reception's drawer sees both as any save: the invoice's version moves and it is signalled.
import { randomUUID } from 'node:crypto';
import {
  INVOICE_RULES,
  type VisitService,
  type VisitServiceChoice,
  type VisitServiceChoices,
} from '@shifa/contracts';
import { invoice, invoiceLine, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, asc, eq, inArray, isNull, ne, or } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { findAppointment } from '../appointments/index.ts';
import { reachIn, visibleCharts, type Who } from './invoice-access.ts';
import { storedDiscount } from './invoice-checks.ts';
import {
  approvalLeft,
  draftFor,
  insertDraft,
  lineOf,
  ofSubject,
  openDraftsOf,
  typeService,
} from './invoice-drafts.ts';
import {
  type BranchMoney,
  type InvoiceRow,
  type LineRow,
  linesOf,
  lockInvoice,
  memberNames,
  money,
  moneyOf,
} from './invoices-store.ts';
import {
  keptLine,
  type PricedLine,
  priced,
  saveInvoice,
  totalsSet,
  writeLines,
} from './invoices-writes.ts';
import { FREQUENT_DAYS_MS, frequentIds } from './service-use.ts';
import { branchServices } from './services-store.ts';
import type { TreatmentLinesPort } from './treatment-lines-port.ts';

/** The visit as billing needs it. */
export interface BilledVisit {
  readonly id: string;
  readonly patientId: string;
  readonly branchId: string;
  readonly doctorMemberId: string;
  readonly appointmentId: string | null;
  readonly typeId: string;
  readonly state: 'draft' | 'signed';
}

const subject = (visit: BilledVisit) => ({
  appointmentId: visit.appointmentId,
  visitId: visit.id,
});

/** The visit's invoices that are not voided, oldest first; `lock`: until the transaction ends. */
async function invoicesOf(tx: Tx, visit: BilledVisit, lock = false): Promise<InvoiceRow[]> {
  const rows = tx
    .select()
    .from(invoice)
    .where(and(ofSubject(subject(visit)), ne(invoice.state, 'voided')))
    // Held by id, as everyone holds several of them.
    .orderBy(asc(invoice.id));
  return (lock ? await rows.for('update') : await rows).toSorted(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  );
}

async function seesPrices(tx: Tx, who: Who, visit: BilledVisit): Promise<boolean> {
  const reach = await reachIn(tx, who, visit.branchId);
  return reach !== null && (await visibleCharts(tx, reach, [visit.patientId])).size > 0;
}

/** Added by the visit's doctor, on a draft of a draft visit, its lab cost not set by reception. */
const removable = (visit: BilledVisit, row: InvoiceRow, line: LineRow): boolean =>
  visit.state === 'draft' &&
  row.state === 'draft' &&
  line.addedByMemberId === visit.doctorMemberId &&
  // A treatment's leaves with its work, on the teeth.
  line.treatment === null &&
  line.labCostMinor === null;

/** A service of a visit: a line of its invoices, or the copy a signed visit keeps of one. */
export type VisitLine = Pick<
  LineRow,
  | 'invoiceId'
  | 'serviceId'
  | 'name'
  | 'quantity'
  | 'unitCurrency'
  | 'unitPriceMinor'
  | 'addedByMemberId'
> & { invoiceLineId: string; removable: boolean };

/**
 * The lines of the visit's invoices now, with their prices: never an answer as they are. `lock`
 * holds the invoices, so what signing copies is what it checked.
 */
export async function visitLines(
  tx: Tx,
  visit: BilledVisit,
  { lock = false } = {},
): Promise<VisitLine[]> {
  const invoices = await invoicesOf(tx, visit, lock);
  const lines = await linesOf(
    tx,
    invoices.map((i) => i.id),
  );
  return invoices.flatMap((row) =>
    lines
      .filter((l) => l.invoiceId === row.id)
      .map((l) => ({
        invoiceLineId: l.id,
        invoiceId: row.id,
        serviceId: l.serviceId,
        name: l.name,
        quantity: l.quantity,
        unitCurrency: l.unitCurrency,
        unitPriceMinor: l.unitPriceMinor,
        addedByMemberId: l.addedByMemberId,
        removable: removable(visit, row, l),
      })),
  );
}

/** `lines` as this member sees them. */
export async function visitLineViews(
  tx: Tx,
  who: Who,
  visit: BilledVisit,
  lines: readonly VisitLine[],
): Promise<VisitService[]> {
  if (lines.length === 0) return [];
  const prices = await seesPrices(tx, who, visit);
  const names = await memberNames(
    tx,
    lines.flatMap((l) => (l.addedByMemberId === null ? [] : [l.addedByMemberId])),
  );
  return lines.map(({ unitCurrency, unitPriceMinor, addedByMemberId, ...line }) => ({
    ...line,
    ...(prices ? { price: money(unitCurrency, unitPriceMinor) } : {}),
    addedByName: addedByMemberId === null ? null : (names.get(addedByMemberId) ?? null),
  }));
}

/** Whether a doctor added a service to the visit that still stands. */
export async function hasVisitServices(tx: Tx, visit: BilledVisit): Promise<boolean> {
  const lines = await linesOf(
    tx,
    (await invoicesOf(tx, visit)).map((i) => i.id),
  );
  return lines.some((l) => l.source === 'visit');
}

/**
 * Those of `visits` that hold services: one a doctor added, or any on the invoice of a visit without
 * an appointment, which nothing else would name once the visit is deleted.
 */
export async function visitsWithServices(
  tx: Tx,
  visits: readonly Pick<BilledVisit, 'id' | 'appointmentId'>[],
): Promise<Set<string>> {
  if (visits.length === 0) return new Set();
  const appointments = visits.flatMap((v) => (v.appointmentId === null ? [] : [v.appointmentId]));
  const rows = await tx
    .selectDistinct({ visitId: invoice.visitId, appointmentId: invoice.appointmentId })
    .from(invoice)
    .innerJoin(invoiceLine, eq(invoiceLine.invoiceId, invoice.id))
    .where(
      and(
        ne(invoice.state, 'voided'),
        or(eq(invoiceLine.source, 'visit'), isNull(invoice.appointmentId)),
        or(
          inArray(
            invoice.visitId,
            visits.map((v) => v.id),
          ),
          inArray(invoice.appointmentId, appointments),
        ),
      ),
    );
  const held = new Set(rows.flatMap((r) => [r.visitId, r.appointmentId]));
  return new Set(
    visits.filter((v) => held.has(v.id) || held.has(v.appointmentId ?? '')).map((v) => v.id),
  );
}

/** What the doctor may add, the type's service and their usual ones named. */
export async function visitServiceChoices(
  tx: Tx,
  who: Who,
  visit: BilledVisit,
  clock: Clock,
): Promise<VisitServiceChoices> {
  const services = await branchServices(tx, visit.branchId);
  const prices = await seesPrices(tx, who, visit);
  const since = new Date(clock.now().getTime() - FREQUENT_DAYS_MS);
  const frequent = await frequentIds(tx, visit.doctorMemberId, visit.branchId, since);
  const active = new Set(services.map((s) => s.id));
  return {
    items: services.map(
      (s): VisitServiceChoice => ({
        serviceId: s.id,
        name: s.name,
        code: s.code,
        ...(prices ? { price: s.price } : {}),
      }),
    ),
    typeServiceId: services.find((s) => s.appointmentTypeIds.includes(visit.typeId))?.id ?? null,
    frequentIds: frequent.filter((id) => active.has(id)).slice(0, INVOICE_RULES.frequentMax),
  };
}

/** The draft saved with `lines`; 409 `discount_exceeds` when its discount no longer fits them. */
export async function saveLines(
  tx: Tx,
  scope: RequestScope,
  row: InvoiceRow,
  lines: readonly PricedLine[],
  { m, at }: { readonly m: BranchMoney; readonly at: Date },
): Promise<InvoiceRow> {
  const currency = !row.currencyChosen && lines[0] ? lines[0].unitCurrency : row.currency;
  let p: ReturnType<typeof priced>;
  try {
    p = priced(lines, storedDiscount(row), currency, m);
  } catch (err) {
    if (err instanceof RequestValidationError) throw new ApiError(409, 'discount_exceeds');
    throw err;
  }
  await writeLines(tx, row, lines, p);
  return saveInvoice(tx, row, scope, at, {
    currency,
    currencyChosen: row.currencyChosen || lines.length > 0,
    discountPct: p.share.toString(),
    ...approvalLeft(row, p),
    ...totalsSet(p, m),
  });
}

/** Whether the visit's appointment, when it has one, was not cancelled or missed. */
export async function attended(tx: Tx, { appointmentId }: BilledVisit): Promise<boolean> {
  if (appointmentId === null) return true;
  const status = (await findAppointment(tx, appointmentId))?.status;
  return status !== 'cancelled' && status !== 'no_show';
}

/**
 * The draft a service goes on: that of its own currency. Without one, the visit's draft takes it
 * converted, as before there were treatments, unless it holds a treatment's line (B-02b criterion 3).
 */
export async function draftOfService(
  tx: Tx,
  { id: visitId, appointmentId }: Pick<BilledVisit, 'appointmentId'> & { id: string | null },
  currency: Currency,
): Promise<InvoiceRow | undefined> {
  const drafts = await openDraftsOf(tx, { appointmentId, visitId });
  const own = draftFor(drafts, currency);
  if (own) return own;
  const lines = await linesOf(
    tx,
    drafts.map((d) => d.id),
  );
  const holds = new Set(lines.flatMap((l) => (l.treatment === null ? [] : [l.invoiceId])));
  return drafts.find((d) => !holds.has(d.id));
}

/** The line added and its invoice; null when no active service has that id. */
export async function addVisitService(
  tx: Tx,
  who: Who,
  visit: BilledVisit,
  input: { serviceId: string; quantity: number },
  clock: Clock,
  treatments: Pick<TreatmentLinesPort, 'chargedAhead'>,
): Promise<{ lineId: string; invoiceId: string } | null> {
  const svc = (await branchServices(tx, visit.branchId)).find((s) => s.id === input.serviceId);
  if (!svc) return null;
  const { doctorMemberId } = visit;
  const line: PricedLine = {
    ...lineOf(svc, {
      source: 'visit',
      quantity: input.quantity,
      doctorMemberId,
      addedByMemberId: doctorMemberId,
    }),
    id: randomUUID(),
  };
  const lineId = line.id ?? '';
  let draft = await draftOfService(tx, visit, svc.currency);
  if (!draft) {
    // A consultation is charged once, and not for an appointment cancelled or missed.
    const first = (await invoicesOf(tx, visit)).length === 0 && (await attended(tx, visit));
    const own = first ? await typeService(tx, visit.branchId, visit.typeId) : null;
    const { patientId, branchId } = visit;
    const of = { ...subject(visit), patientId };
    // The doctor adding the type's own service adds it once; an agreement may charge it already.
    const isOwn = own?.id === svc.id || (own && (await treatments.chargedAhead(tx, of, own.id)));
    const type = isOwn ? null : own;
    const opening = {
      source: 'appointment_type',
      quantity: 1,
      doctorMemberId,
      addedByMemberId: null,
    } as const;
    const opened = await insertDraft(
      tx,
      who.scope,
      { ...subject(visit), patientId, branchId, doctorMemberId },
      type ? [lineOf(type, opening), line] : [line],
      { m: await moneyOf(tx, who.scope.tenantId, branchId, clock), at: clock.now() },
    );
    if (opened) return { lineId, invoiceId: opened.id };
    draft = await draftOfService(tx, visit, svc.currency);
    if (!draft) throw new Error('a visit’s draft neither opened nor found');
  }
  const held = (await linesOf(tx, [draft.id])).map(keptLine);
  if (held.length >= INVOICE_RULES.linesMax) throw new ApiError(409, 'invoice_full');
  const m = await moneyOf(tx, who.scope.tenantId, draft.branchId, clock);
  await saveLines(tx, who.scope, draft, [...held, line], { m, at: clock.now() });
  return { lineId, invoiceId: draft.id };
}

/** The line removed, or null when the visit has none with that id. */
export async function removeVisitService(
  tx: Tx,
  who: Who,
  visit: BilledVisit,
  lineId: string,
  clock: Clock,
): Promise<{ invoiceId: string; serviceId: string } | null> {
  const ids = (await invoicesOf(tx, visit)).map((i) => i.id);
  const found = (await linesOf(tx, ids)).find((l) => l.id === lineId);
  const row = found ? await lockInvoice(tx, found.invoiceId) : null;
  // Read again under the lock: reception may have saved, issued or voided it meanwhile.
  const lines = row ? await linesOf(tx, [row.id]) : [];
  const line = lines.find((l) => l.id === lineId);
  if (!row || !line || row.state === 'voided') return null;
  if (line.addedByMemberId !== visit.doctorMemberId) throw new ApiError(403, 'forbidden');
  if (row.state !== 'draft') throw new ApiError(409, 'invoice_not_draft');
  if (line.treatment !== null) throw new ApiError(409, 'line_of_plan');
  // What reception wrote on a doctor's own line is not the doctor's to drop (gap 61 of A-06).
  if (line.labCostMinor !== null) throw new ApiError(403, 'own_line');
  const left = lines.filter((l) => l.id !== lineId).map(keptLine);
  const m = await moneyOf(tx, who.scope.tenantId, row.branchId, clock);
  await saveLines(tx, who.scope, row, left, { m, at: clock.now() });
  return { invoiceId: row.id, serviceId: line.serviceId };
}
