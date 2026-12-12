// Invoices (spec A-06 criteria 11–14, 35–38, 33; slice A-06-04b; contract rows «الفاتورة»):
// * `open`: a draft for a chart, a doctor and optionally an appointment of the chart in the
//   branch (`billing.charge` there; a doctor their own patients only); the appointment type's
//   service comes first, in its currency; an open draft of the same appointment is answered
//   instead of a second; `commandId` replays;
// * `read`: `billing.view` in its branch (404 otherwise, and a doctor's not-own patient);
// * `update`: a draft's lines and discounts with `expectVersion` (409 `stale` with the invoice);
//   lines keep the price they were added at; a discount above the clinic's limit needs
//   `billing.discount.above_limit` (403 `discount_above_limit`) and a reason code; a doctor never
//   sets the lab cost of their own line (403 `own_line`);
// * `currency`: every line reconverted at the receive rate in force; refused once a payment or a
//   deposit fixed it (409 `currency_locked`) or without a rate (409 `no_rate_today`);
// * `issue`: the clinic's next number of the year (the setup row is locked, so numbers follow one
//   another and are never reused); the first issue locks the base currency (criterion 3).
// Every write raises the version and writes the `billing.invoice` signal.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Invoice, OpenInvoiceRequest, UpdateInvoiceRequest } from '@shifa/contracts';
import { billingSetup, invoice, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { dec } from '@shifa/money';
import { and, eq } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { findAppointment } from '../appointments/index.ts';
import { bookedCharts, inactiveCharts, isActiveDoctor } from '../patients/index.ts';
import { todayIn } from '../scheduling/index.ts';
import {
  assertChart,
  openReach,
  type Reach,
  readReach,
  type Who,
  writeReach,
} from './invoice-access.ts';
import type { Discount } from './invoice-rules.ts';
import {
  type BranchMoney,
  findInvoice,
  type InvoiceRow,
  invoiceView,
  linesOf,
  lockInvoice,
  moneyOf,
} from './invoices-store.ts';
import {
  auditInvoice,
  invalid,
  keepCommand,
  keptLine,
  movedAmount,
  nextNumber,
  type PricedLine,
  priced,
  pricedLines,
  replayOf,
  saveInvoice,
  signalInvoice,
  totalsSet,
  writeLines,
} from './invoices-writes.ts';
import { branchServices } from './services-store.ts';
import { activeBranches, billingValues, lockSetup } from './settings-store.ts';

@Injectable()
export class BillingInvoicesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  open(who: Who, body: OpenInvoiceRequest): Promise<Invoice> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const reach = await openReach(tx, who, body.branchId);
      if (!(await activeBranches(tx)).some((b) => b.id === body.branchId)) {
        throw new NotFoundException();
      }
      const replayed = await replayOf(tx, scope, body.commandId, 'invoice_open');
      if (replayed) {
        // A kept id answers the same open only: another chart or appointment is another write.
        const kept = await this.#found(tx, replayed);
        if (
          kept.patientId !== body.patientId ||
          kept.branchId !== body.branchId ||
          kept.appointmentId !== (body.appointmentId ?? null)
        ) {
          throw new ApiError(409, 'command_id_taken');
        }
        return this.#view(tx, kept);
      }
      await this.#assertChart(tx, reach, body.patientId);
      if (!(await isActiveDoctor(tx, body.doctorMemberId))) throw new NotFoundException();
      let typeId: string | null = null;
      if (body.appointmentId !== undefined) {
        const appointment = await findAppointment(tx, body.appointmentId);
        if (
          appointment?.patientId !== body.patientId ||
          appointment.branchId !== body.branchId ||
          appointment.status === 'cancelled'
        ) {
          throw new NotFoundException();
        }
        typeId = appointment.typeId;
        // At most one open draft per appointment (a partial unique index); voided ones stay.
        const [open] = await tx
          .select()
          .from(invoice)
          .where(and(eq(invoice.appointmentId, body.appointmentId), eq(invoice.state, 'draft')));
        if (open) {
          await keepCommand(tx, scope, { ...body, kind: 'invoice_open', targetId: open.id });
          return this.#view(tx, open);
        }
      }
      const m = await moneyOf(tx, scope.tenantId, body.branchId, this.clock);
      const lines: PricedLine[] = [];
      if (typeId !== null) {
        const svc = (await branchServices(tx, body.branchId)).find((s) =>
          s.appointmentTypeIds.includes(typeId),
        );
        if (svc) {
          lines.push({
            serviceId: svc.id,
            name: svc.name,
            source: 'appointment_type',
            priceSource: svc.priceSource,
            unitCurrency: svc.currency,
            unitPriceMinor: BigInt(svc.price.minor),
            quantity: 1,
            discount: null,
            labCostMinor: null,
            doctorMemberId: body.doctorMemberId,
          });
        }
      }
      const currency: Currency = lines[0]?.unitCurrency ?? m.base;
      const p = priced(lines, null, currency, m);
      const at = this.clock.now();
      const [row] = await tx
        .insert(invoice)
        .values({
          tenantId: scope.tenantId,
          patientId: body.patientId,
          branchId: body.branchId,
          doctorMemberId: body.doctorMemberId,
          appointmentId: body.appointmentId ?? null,
          currency,
          currencyChosen: lines.length > 0,
          ...totalsSet(p, m),
          createdBy: scope.userId,
          updatedBy: scope.userId,
          createdAt: at,
          updatedAt: at,
        })
        .returning();
      if (!row) throw new Error('invoice not written');
      await writeLines(tx, row, lines, p);
      await keepCommand(tx, scope, { ...body, kind: 'invoice_open', targetId: row.id });
      await signalInvoice(tx, row);
      return this.#view(tx, row);
    });
  }

  read(who: Who, id: string): Promise<Invoice> {
    return this.tenants.run(who.scope, async (tx) => {
      const row = await this.#found(tx, id);
      await readReach(tx, who, row);
      return this.#view(tx, row);
    });
  }

  update(who: Who, id: string, body: UpdateInvoiceRequest, requestId: string): Promise<Invoice> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const row = await this.#locked(tx, id);
      const reach = await writeReach(tx, who, row);
      await this.#fresh(tx, row, body.expectVersion);
      if (row.state !== 'draft')
        throw new ApiError(409, row.state === 'voided' ? 'voided' : 'not_draft');
      const existing = await linesOf(tx, [row.id]);
      const lines = await pricedLines(tx, row, body.lines, existing);
      this.#ownLine(reach, lines, existing);
      // An empty draft takes its first line's currency until a currency is chosen.
      const currency = !row.currencyChosen && lines[0] ? lines[0].unitCurrency : row.currency;
      const m = await moneyOf(tx, scope.tenantId, row.branchId, this.clock);
      const discount: Discount | null = body.discount ?? null;
      const p = priced(lines, discount, currency, m);
      const approval = await this.#discountApproval(
        tx,
        who,
        row,
        p.share,
        body,
        requestId,
        currency,
      );
      await writeLines(tx, row, lines, p);
      const saved = await saveInvoice(tx, row, scope, this.clock.now(), {
        currency,
        currencyChosen: row.currencyChosen || lines.length > 0,
        discountKind: discount?.kind ?? null,
        discountValue: discount?.value ?? null,
        ...approval,
        ...totalsSet(p, m),
      });
      return this.#view(tx, saved, m);
    });
  }

  currency(
    who: Who,
    id: string,
    body: { expectVersion: number; currency: Currency },
  ): Promise<Invoice> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const row = await this.#locked(tx, id);
      await writeReach(tx, who, row);
      const lock = row.currencyLock ?? (row.paidMinor > 0n ? 'payment' : null);
      if (lock !== null) {
        const error = new ApiError(409, 'currency_locked');
        error.figures = { lockReason: lock };
        throw error;
      }
      await this.#fresh(tx, row, body.expectVersion);
      if (row.state !== 'draft')
        throw new ApiError(409, row.state === 'voided' ? 'voided' : 'not_draft');
      const m = await moneyOf(tx, scope.tenantId, row.branchId, this.clock);
      if (!m.enabled.includes(body.currency)) throw invalid('body.currency', 'currency_off');
      const lines = (await linesOf(tx, [row.id])).map(keptLine);
      // An amount off the whole invoice follows it into the new currency.
      let discount: Discount | null =
        row.discountKind === null || row.discountValue === null
          ? null
          : { kind: row.discountKind, value: dec(row.discountValue).toString() };
      if (discount?.kind === 'amount' && body.currency !== row.currency) {
        const moved = movedAmount(BigInt(discount.value), row.currency, body.currency, m);
        discount = { kind: 'amount', value: moved.toString() };
      }
      const p = priced(lines, discount, body.currency, m);
      await writeLines(tx, row, lines, p);
      const saved = await saveInvoice(tx, row, scope, this.clock.now(), {
        currency: body.currency,
        currencyChosen: true,
        discountValue: discount?.value ?? null,
        ...totalsSet(p, m),
      });
      return this.#view(tx, saved, m);
    });
  }

  issue(
    who: Who,
    id: string,
    body: { commandId: string; deviceTime: string; expectVersion: number },
    requestId: string,
  ): Promise<Invoice> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const found = await this.#found(tx, id);
      await writeReach(tx, who, found);
      if (await replayOf(tx, scope, body.commandId, 'invoice_issue', id)) {
        return this.#view(tx, found);
      }
      // The clinic's issues run one at a time: numbers follow one another, the base stays put.
      const setup = await lockSetup(tx, scope.tenantId);
      const row = await this.#locked(tx, id);
      await this.#fresh(tx, row, body.expectVersion);
      if (row.state !== 'draft')
        throw new ApiError(409, row.state === 'voided' ? 'voided' : 'not_draft');
      const lines = await linesOf(tx, [row.id]);
      if (lines.length === 0) throw new ApiError(409, 'empty_invoice');
      const m = await moneyOf(tx, scope.tenantId, row.branchId, this.clock);
      const discount: Discount | null =
        row.discountKind === null || row.discountValue === null
          ? null
          : { kind: row.discountKind, value: dec(row.discountValue).toString() };
      const p = priced(lines.map(keptLine), discount, row.currency, m);
      const values = await billingValues(tx, scope.tenantId);
      const over = p.share.greaterThan(dec(values.discountLimitPct));
      if (over && row.discountApprovedBy === null && !this.#mayDiscount(who, row.branchId)) {
        throw this.#aboveLimit(values.discountLimitPct);
      }
      const at = this.clock.now();
      const year = Number.parseInt(todayIn(m.zone, this.clock).slice(0, 4), 10);
      const number = await nextNumber(tx, scope.tenantId, year);
      if (setup.firstPostingAt === null) {
        await tx
          .update(billingSetup)
          // The base locks as it stands now (criterion 3), stored so the cascade never moves it.
          .set({ firstPostingAt: at, lockedBase: values.base })
          .where(eq(billingSetup.tenantId, scope.tenantId));
      }
      const saved = await saveInvoice(tx, row, scope, at, {
        state: 'issued',
        numberYear: year,
        number,
        issuedAt: at,
        issuedBy: scope.userId,
      });
      await keepCommand(tx, scope, { ...body, kind: 'invoice_issue', targetId: row.id });
      await auditInvoice(tx, scope, {
        requestId,
        targetId: row.id,
        event: 'billing.invoice_issued',
        data: {
          currency: row.currency,
          lines: lines.length,
          discounted: p.totals.discount > 0n,
          ...(row.discountReasonCode ? { discountReasonCode: row.discountReasonCode } : {}),
        },
      });
      return this.#view(tx, saved, m);
    });
  }

  #mayDiscount(who: Who, branchId: string): boolean {
    return who.permissions.holdsIn(who.principal, 'billing.discount.above_limit', branchId);
  }

  #aboveLimit(limitPct: string): ApiError {
    const error = new ApiError(403, 'discount_above_limit');
    error.figures = { limitPct };
    return error;
  }

  /** The discount's approval columns: none within the limit; above it, the permission and a code. */
  async #discountApproval(
    tx: Tx,
    who: Who,
    row: InvoiceRow,
    share: ReturnType<typeof priced>['share'],
    body: UpdateInvoiceRequest,
    requestId: string,
    currency: Currency,
  ): Promise<Pick<InvoiceRow, 'discountReasonCode' | 'discountApprovedBy'>> {
    const values = await billingValues(tx, who.scope.tenantId);
    if (!share.greaterThan(dec(values.discountLimitPct))) {
      return { discountReasonCode: null, discountApprovedBy: null };
    }
    if (!this.#mayDiscount(who, row.branchId)) throw this.#aboveLimit(values.discountLimitPct);
    const reasonCode = body.discountReasonCode ?? null;
    if (reasonCode === null) throw invalid('body.discountReasonCode', 'reason_required');
    await auditInvoice(tx, who.scope, {
      requestId,
      targetId: row.id,
      event: 'billing.discount_above_limit',
      data: { reasonCode, currency },
    });
    return { discountReasonCode: reasonCode, discountApprovedBy: who.scope.userId };
  }

  /** 403 `own_line`: a doctor's lab cost changed on a line of their own (gap 61). */
  #ownLine(
    reach: Reach,
    lines: readonly PricedLine[],
    existing: readonly { id: string; labCostMinor: bigint | null }[],
  ): void {
    if (reach.me === null) return;
    for (const l of lines) {
      if (l.doctorMemberId !== reach.me) continue;
      const before = existing.find((e) => e.id === l.id)?.labCostMinor ?? null;
      if (l.labCostMinor !== before) throw new ApiError(403, 'own_line');
    }
  }

  async #assertChart(tx: Tx, reach: Reach, patientId: string): Promise<void> {
    const chart = (await bookedCharts(tx, [patientId])).get(patientId);
    if (!chart || (await inactiveCharts(tx, [patientId])).has(patientId)) {
      throw new NotFoundException();
    }
    await assertChart(tx, reach, patientId);
  }

  async #found(tx: Tx, id: string): Promise<InvoiceRow> {
    const row = await findInvoice(tx, id);
    if (!row) throw new NotFoundException();
    return row;
  }

  async #locked(tx: Tx, id: string): Promise<InvoiceRow> {
    const row = await lockInvoice(tx, id);
    if (!row) throw new NotFoundException();
    return row;
  }

  /** 409 `stale` with the invoice now (improvement 7). */
  async #fresh(tx: Tx, row: InvoiceRow, expectVersion: number): Promise<void> {
    if (row.version === expectVersion) return;
    const error = new ApiError(409, 'stale');
    error.figures = { invoice: await this.#view(tx, row) };
    throw error;
  }

  async #view(tx: Tx, row: InvoiceRow, m?: BranchMoney): Promise<Invoice> {
    return invoiceView(tx, row, m ?? (await moneyOf(tx, row.tenantId, row.branchId, this.clock)));
  }
}
