// Invoices (spec A-06 criteria 11–14, 35–38, 33; slice A-06-04b; contract rows «الفاتورة»):
// * `open`: a draft for a chart, a doctor and optionally an appointment of the chart in the
//   branch (`billing.charge` there; a doctor their own patients only); the appointment type's
//   service comes first, in its currency; an open draft of the same appointment, else its
//   issued or paid invoice, is answered instead of a second; `commandId` replays;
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
import { billingSetup, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { dec } from '@shifa/money';
import { eq } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { findAppointment, isWaiting } from '../appointments/index.ts';
import { bookedCharts, inactiveCharts, isActiveDoctor } from '../patients/index.ts';
import { todayIn } from '../scheduling/index.ts';
import { settleDeposits } from './deposit-issue.ts';
import { assertCurrencyFree, assertTreatmentsKept, ownCurrencyOnly } from './draft-currencies.ts';
import {
  assertBillingDevice,
  assertChart,
  openReach,
  type Reach,
  readReach,
  type Who,
  writeReach,
} from './invoice-access.ts';
import {
  assertApproved,
  checkLabCosts,
  discountApproval,
  storedDiscount,
} from './invoice-checks.ts';
import {
  insertDraft,
  lineOf,
  openDraftOf,
  standingInvoiceOf,
  typeService,
} from './invoice-drafts.ts';
import { baseTotalOf, type Discount } from './invoice-rules.ts';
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
  priced,
  pricedLines,
  replayOf,
  saveInvoice,
  totalsSet,
  writeLines,
} from './invoices-writes.ts';
import { activeBranches, billingValues, lockSetup } from './settings-store.ts';
import { VISIT_INVOICES_PORT, type VisitInvoicesPort } from './visit-invoices-port.ts';

@Injectable()
export class BillingInvoicesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(VISIT_INVOICES_PORT) private readonly visits: VisitInvoicesPort,
  ) {}

  open(who: Who, body: OpenInvoiceRequest): Promise<Invoice> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const reach = await openReach(tx, who, body.branchId);
      await assertBillingDevice(tx, who);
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
      // A doctor charges under their own name only (security review N3).
      if (reach.limited && body.doctorMemberId !== reach.me) throw new NotFoundException();
      let typeId: string | null = null;
      if (body.appointmentId !== undefined) {
        const appointment = await findAppointment(tx, body.appointmentId);
        if (
          appointment?.patientId !== body.patientId ||
          appointment.branchId !== body.branchId ||
          appointment.memberId !== body.doctorMemberId ||
          appointment.status === 'cancelled' ||
          // A request nobody accepted yet is no appointment to charge for (A-11a-04).
          isWaiting(appointment)
        ) {
          throw new NotFoundException();
        }
        typeId = appointment.typeId;
      }
      const { patientId, branchId, doctorMemberId } = body;
      const subject = { appointmentId: body.appointmentId ?? null, visitId: null };
      const opened = async () => {
        const type = typeId === null ? null : await typeService(tx, branchId, typeId);
        const first = { source: 'appointment_type', quantity: 1 } as const;
        return insertDraft(
          tx,
          scope,
          { ...subject, patientId, branchId, doctorMemberId },
          type ? [lineOf(type, { ...first, doctorMemberId, addedByMemberId: null })] : [],
          {
            m: await moneyOf(tx, scope.tenantId, branchId, this.clock),
            at: this.clock.now(),
          },
        );
      };
      // At most one open draft per appointment (a partial unique index), whoever opens it first:
      // reception here or the doctor's services (A-07-06); voided ones stay. With no draft, the
      // appointment's issued or paid invoice is answered: a second would charge the visit twice.
      const row =
        (await openDraftOf(tx, subject)) ??
        (await standingInvoiceOf(tx, subject.appointmentId)) ??
        (await opened()) ??
        (await openDraftOf(tx, subject));
      if (!row) throw new Error('invoice not written');
      await this.visits.changed(tx, row);
      await keepCommand(tx, scope, { ...body, kind: 'invoice_open', targetId: row.id });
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
      body.lines.forEach((l, i) => {
        // One line once: a kept id named twice would be written twice.
        if (l.id !== undefined && body.lines.findIndex((o) => o.id === l.id) !== i) {
          throw new RequestValidationError([
            { path: `body.lines.${String(i)}.id`, code: 'invalid_value' },
          ]);
        }
      });
      const m = await moneyOf(tx, scope.tenantId, row.branchId, this.clock);
      const at = this.clock.now();
      const asked = await pricedLines(tx, row, body.lines, existing);
      assertTreatmentsKept(existing, asked);
      const lines = await ownCurrencyOnly(tx, who, { row, existing }, asked, { m, at });
      // An empty draft takes its first line's currency until a currency is chosen.
      const currency = !row.currencyChosen && lines[0] ? lines[0].unitCurrency : row.currency;
      if (currency !== row.currency) await assertCurrencyFree(tx, row, currency);
      await checkLabCosts(tx, who, reach, { row, lines, existing, currency, requestId });
      const discount: Discount | null = body.discount ?? null;
      const p = priced(lines, discount, currency, m);
      const approval = await discountApproval(tx, who, {
        row,
        share: p.share,
        reasonCode: body.discountReasonCode ?? null,
        currency,
        requestId,
      });
      await writeLines(tx, row, lines, p);
      const saved = await saveInvoice(tx, row, scope, at, {
        currency,
        currencyChosen: row.currencyChosen || lines.length > 0,
        discountKind: discount?.kind ?? null,
        discountValue: discount?.value ?? null,
        ...approval,
        ...totalsSet(p, m),
      });
      await this.visits.changed(tx, saved);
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
      // Amounts held in the invoice's currency follow it: the invoice's amount discount and each
      // line's lab cost (review B2), at the receive rates in force.
      const move = (minor: bigint) => movedAmount(minor, row.currency, body.currency, m);
      const held = await linesOf(tx, [row.id]);
      if (body.currency !== row.currency) {
        if (held.some((l) => l.treatment !== null)) throw new ApiError(409, 'line_of_plan');
        await assertCurrencyFree(tx, row, body.currency);
      }
      const lines = held.map((l) => {
        const line = keptLine(l);
        return line.labCostMinor === null
          ? line
          : { ...line, labCostMinor: move(line.labCostMinor) };
      });
      let discount = storedDiscount(row);
      if (discount?.kind === 'amount') {
        discount = { kind: 'amount', value: move(BigInt(discount.value)).toString() };
      }
      const p = priced(lines, discount, body.currency, m);
      // A moved amount is rounded to whole minor units of the new currency, which can nudge its
      // share past the limit: the discount is the one already measured, so its share is kept.
      const share = discount?.kind === 'amount' ? dec(row.discountPct) : p.share;
      await assertApproved(tx, who, row, share);
      await writeLines(tx, row, lines, p);
      const saved = await saveInvoice(tx, row, scope, this.clock.now(), {
        currency: body.currency,
        currencyChosen: true,
        discountValue: discount?.value ?? null,
        discountPct: share.toString(),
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
      await assertBillingDevice(tx, who);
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
      // Issue keeps the snapshot the draft was saved with (review N1), checked against today's
      // limit as saved; a base changed since the save takes a new base total, and so does a draft
      // saved before its currency had a rate: it has no base total to keep (audit BIL-7).
      await assertApproved(tx, who, row, dec(row.discountPct));
      const values = await billingValues(tx, scope.tenantId);
      const base = baseTotalOf(m.base, m.rates, row.currency, row.totalMinor);
      const rebased =
        row.baseCurrency === values.base && row.baseTotalMinor !== null
          ? {}
          : {
              baseCurrency: m.base,
              baseTotalMinor: base?.minor ?? null,
              baseRateId: base?.rate?.id ?? null,
              baseRate: base?.rate?.receive ?? null,
            };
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
      // A draft's deposits count now; what they held above the total becomes credit (OD-206).
      const deposits = await settleDeposits(tx, scope, row, lines, m, at);
      const saved = await saveInvoice(tx, row, scope, at, {
        // Nothing to pay: a zero-total invoice is paid as it is issued (A-06-06, review N8).
        state: row.totalMinor === 0n ? 'paid' : (deposits?.state ?? 'issued'),
        ...(deposits ? { paidMinor: deposits.paidMinor } : {}),
        numberYear: year,
        number,
        issuedAt: at,
        issuedBy: scope.userId,
        ...rebased,
      });
      await this.visits.changed(tx, saved);
      await keepCommand(tx, scope, { ...body, kind: 'invoice_issue', targetId: row.id });
      await auditInvoice(tx, scope, {
        requestId,
        targetId: row.id,
        event: 'billing.invoice_issued',
        data: {
          currency: row.currency,
          lines: lines.length,
          discounted: row.discountMinor > 0n,
          ...(row.discountReasonCode ? { discountReasonCode: row.discountReasonCode } : {}),
        },
      });
      return this.#view(tx, saved, m);
    });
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
