// What happens to an invoice after it is drawn up (spec A-06 criteria 13, 33, 38; slice A-06-04b;
// contract rows «إلغاء الفاتورة», «تكلفة المخبر», «بانتظار الدفع اليوم», «طباعة الفاتورة»):
// * `void`: `billing.void` in its branch and a reason code (the note stays off the audit row); an
//   invoice with payments is refused (409 `has_payments` with what was paid); voided stays voided
//   (409 `voided`) and keeps its number; `reopenWithLines` opens a new draft with the same lines at
//   the prices they had (improvement 12). A draft can be voided too, freeing its appointment;
// * `labCost`: a line of an issued invoice, never by the line's own doctor (403 `own_line`, gap 61);
// * `unpaidToday`: the branch's drafts and owed invoices opened today, not voided (a doctor's own
//   patients only);
// * `print`: the A5 data with the rates footer; `copy=true` marks a reprint.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  Invoice,
  InvoicePrint,
  InvoiceVoidResult,
  UnpaidInvoiceList,
  VoidReasonCode,
} from '@shifa/contracts';
import { branch, invoice, invoiceLine, type Tx, tenant } from '@shifa/db';
import { dec } from '@shifa/money';
import { and, asc, eq, gte, lt, ne } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { bookedCharts } from '../patients/index.ts';
import { PrintBranding } from '../print/index.ts';
import { dayBounds, todayIn } from '../scheduling/index.ts';
import { reachIn, readReach, visibleCharts, type Who, writeReach } from './invoice-access.ts';
import { storedDiscount } from './invoice-checks.ts';
import { joinDraft, openDraftOf } from './invoice-drafts.ts';
import {
  type BranchMoney,
  balanceOf,
  equivalentsWire,
  findInvoice,
  type InvoiceRow,
  invoiceView,
  linesOf,
  lockInvoice,
  memberNames,
  money,
  moneyOf,
  numberText,
} from './invoices-store.ts';
import {
  auditInvoice,
  keptLine,
  type PricedLine,
  priced,
  saveInvoice,
  signalInvoice,
  totalsSet,
  writeLines,
} from './invoices-writes.ts';
import { activeBranches } from './settings-store.ts';
import { VISIT_INVOICES_PORT, type VisitInvoicesPort } from './visit-invoices-port.ts';

@Injectable()
export class BillingInvoiceActionsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(VISIT_INVOICES_PORT) private readonly visits: VisitInvoicesPort,
    @Inject(PrintBranding) private readonly branding: PrintBranding,
  ) {}

  void(
    who: Who,
    id: string,
    body: {
      expectVersion: number;
      reasonCode: VoidReasonCode;
      note?: string | undefined;
      reopenWithLines?: boolean | undefined;
    },
    requestId: string,
  ): Promise<InvoiceVoidResult> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const row = await this.#locked(tx, id);
      await readReach(tx, who, row);
      if (!who.permissions.holdsIn(who.principal, 'billing.void', row.branchId)) {
        throw new ApiError(403, 'forbidden');
      }
      if (row.state === 'voided') throw new ApiError(409, 'voided');
      // The replacement is a new draft: it needs `billing.charge` there too (review N9).
      const reopens = body.reopenWithLines === true;
      if (reopens && !who.permissions.holdsIn(who.principal, 'billing.charge', row.branchId)) {
        throw new ApiError(403, 'forbidden');
      }
      await this.#fresh(tx, row, body.expectVersion);
      if (row.paidMinor > 0n) {
        const error = new ApiError(409, 'has_payments');
        error.figures = { paid: money(row.currency, row.paidMinor) };
        throw error;
      }
      const at = this.clock.now();
      let gone = await saveInvoice(tx, row, scope, at, {
        state: 'voided',
        voidedAt: at,
        voidedBy: scope.userId,
        voidReasonCode: body.reasonCode,
        voidNote: body.note ?? null,
      });
      const m = await moneyOf(tx, scope.tenantId, row.branchId, this.clock);
      let replacement: Invoice | null = null;
      if (reopens) {
        // The same lines at the prices they had, as new rows of the new draft.
        const fresh = (await linesOf(tx, [row.id])).map(
          (l): PricedLine => ({ ...keptLine(l), id: undefined }),
        );
        // The doctor's services after its issue opened a draft already, or do so at this moment (the
        // insert waits for them and finds theirs): the lines join it.
        const joined = async () => {
          const draft = await openDraftOf(tx, row);
          return draft ? joinDraft(tx, scope, { draft, from: row }, fresh, { m, at }) : null;
        };
        const next =
          (await joined()) ??
          (await this.#reopened(tx, who, row, fresh, { m, at })) ??
          (await joined());
        if (!next) throw new Error('replacement not written');
        const [linked] = await tx
          .update(invoice)
          .set({ replacedById: next.id })
          .where(eq(invoice.id, gone.id))
          .returning();
        if (linked) gone = linked;
        replacement = await invoiceView(tx, next, m);
      }
      await this.visits.changed(tx, row);
      await auditInvoice(tx, scope, {
        requestId,
        targetId: row.id,
        event: 'billing.invoice_voided',
        data: { reasonCode: body.reasonCode, replaced: replacement !== null },
      });
      return { invoice: await invoiceView(tx, gone, m), replacement };
    });
  }

  /** A new draft like the voided `row` (lines, currency, discount); null beside another's draft. */
  async #reopened(
    tx: Tx,
    { scope }: Who,
    row: InvoiceRow,
    fresh: readonly PricedLine[],
    { m, at }: { m: BranchMoney; at: Date },
  ): Promise<InvoiceRow | null> {
    const p = priced(fresh, storedDiscount(row), row.currency, m);
    const [next] = await tx
      .insert(invoice)
      .values({
        tenantId: scope.tenantId,
        patientId: row.patientId,
        branchId: row.branchId,
        doctorMemberId: row.doctorMemberId,
        appointmentId: row.appointmentId,
        visitId: row.visitId,
        currency: row.currency,
        currencyChosen: true,
        discountKind: row.discountKind,
        discountValue: row.discountValue,
        discountReasonCode: row.discountReasonCode,
        discountApprovedBy: row.discountApprovedBy,
        discountPct: p.share.toString(),
        replacesId: row.id,
        ...totalsSet(p, m),
        createdBy: scope.userId,
        updatedBy: scope.userId,
        createdAt: at,
        updatedAt: at,
      })
      .onConflictDoNothing()
      .returning();
    if (!next) return null;
    await writeLines(tx, next, fresh, p);
    await signalInvoice(tx, next);
    return next;
  }

  labCost(
    who: Who,
    id: string,
    lineId: string,
    body: { expectVersion: number; amount: string | null },
    requestId: string,
  ): Promise<Invoice> {
    const { scope } = who;
    return this.tenants.run(scope, async (tx) => {
      const row = await this.#locked(tx, id);
      const reach = await writeReach(tx, who, row);
      const [line] = await tx
        .select()
        .from(invoiceLine)
        .where(and(eq(invoiceLine.id, lineId), eq(invoiceLine.invoiceId, row.id)));
      if (!line) throw new NotFoundException();
      if (reach.me !== null && line.doctorMemberId === reach.me) {
        throw new ApiError(403, 'own_line');
      }
      if (row.state === 'voided') throw new ApiError(409, 'voided');
      await this.#fresh(tx, row, body.expectVersion);
      if (row.state === 'draft') throw new ApiError(409, 'not_draft');
      const amount = body.amount === null ? null : BigInt(body.amount);
      await tx.update(invoiceLine).set({ labCostMinor: amount }).where(eq(invoiceLine.id, line.id));
      const saved = await saveInvoice(tx, row, scope, this.clock.now(), {});
      await auditInvoice(tx, scope, {
        requestId,
        targetId: row.id,
        event: 'billing.lab_cost_set',
        data: { currency: row.currency, cleared: amount === null },
      });
      return this.#view(tx, saved);
    });
  }

  unpaidToday(who: Who, branchId: string): Promise<UnpaidInvoiceList> {
    return this.tenants.run(who.scope, async (tx) => {
      const place = (await activeBranches(tx)).find((b) => b.id === branchId);
      if (!place) throw new NotFoundException();
      const reach = await reachIn(tx, who, branchId);
      if (!reach) throw new NotFoundException();
      const { start, end } = dayBounds(todayIn(place.timeZone, this.clock), place.timeZone);
      const rows = await tx
        .select()
        .from(invoice)
        .where(
          and(
            eq(invoice.branchId, branchId),
            ne(invoice.state, 'voided'),
            ne(invoice.state, 'paid'),
            gte(invoice.createdAt, start),
            lt(invoice.createdAt, end),
          ),
        )
        .orderBy(asc(invoice.createdAt), asc(invoice.id));
      const seen = await visibleCharts(
        tx,
        reach,
        rows.map((r) => r.patientId),
      );
      const mine = rows.filter((r) => seen.has(r.patientId));
      const m = await moneyOf(tx, who.scope.tenantId, branchId, this.clock);
      const charts = await bookedCharts(
        tx,
        mine.map((r) => r.patientId),
      );
      const doctors = await memberNames(
        tx,
        mine.map((r) => r.doctorMemberId),
      );
      return {
        items: mine.map((r) => {
          const chart = charts.get(r.patientId);
          const balance = balanceOf(r);
          return {
            id: r.id,
            number: numberText(r),
            state: r.state,
            patient: {
              id: r.patientId,
              displayName: chart?.displayName ?? '',
              fileNumber: chart?.fileNumber ?? 0,
            },
            doctor: { memberId: r.doctorMemberId, name: doctors.get(r.doctorMemberId) ?? null },
            balance: money(r.currency, balance),
            equivalents: equivalentsWire(m, r.currency, balance),
            createdAt: r.createdAt.toISOString(),
          };
        }),
      };
    });
  }

  async print(who: Who, id: string, copy: boolean, withPlan = false): Promise<InvoicePrint> {
    const { named, ...printed } = await this.#printed(who, id, copy, withPlan);
    return { ...printed, branding: await this.branding.withLogo(who.scope, named) };
  }

  #printed(who: Who, id: string, copy: boolean, withPlan: boolean) {
    return this.tenants.run(who.scope, async (tx) => {
      const row = await findInvoice(tx, id);
      if (!row) throw new NotFoundException();
      await readReach(tx, who, row);
      const m = await moneyOf(tx, row.tenantId, row.branchId, this.clock);
      const view = await invoiceView(tx, row, m);
      const [names] = await tx
        .select({ clinic: tenant.name, branch: branch.name })
        .from(branch)
        .innerJoin(tenant, eq(tenant.id, branch.tenantId))
        .where(eq(branch.id, row.branchId));
      const lines = await linesOf(tx, [row.id]);
      const clinicName = names?.clinic ?? '';
      return {
        clinicName,
        named: await this.branding.names(tx, clinicName),
        branchName: names?.branch ?? '',
        number: view.number,
        provisionalNumber: view.provisionalNumber,
        state: view.state,
        issuedAt: view.issuedAt,
        timeZone: m.zone,
        patient: view.patient,
        doctor: view.doctor,
        lines: lines.map((l) => ({
          name: l.name,
          unitPrice: money(l.unitCurrency, l.unitPriceMinor),
          quantity: l.quantity,
          discount:
            l.discountKind === null ? null : money(row.currency, l.grossMinor - l.totalMinor),
          total: money(row.currency, l.totalMinor),
        })),
        totals: view.totals,
        equivalents: view.equivalents,
        plan: withPlan ? view.plan : null,
        ratesFooter: ratesFooter(m),
        sypDisplay: m.sypDisplay,
        copy: copy ? { printedAt: this.clock.now().toISOString() } : null,
      } satisfies Omit<InvoicePrint, 'branding'> & { named: object };
    });
  }

  async #locked(tx: Tx, id: string): Promise<InvoiceRow> {
    const row = await lockInvoice(tx, id);
    if (!row) throw new NotFoundException();
    return row;
  }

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

/** The rates in force in the branch, by currency (the print's footer). */
export function ratesFooter(m: BranchMoney): InvoicePrint['ratesFooter'] {
  return (['SYP', 'TRY', 'USD'] as const).flatMap((currency) => {
    const r = m.rates[currency];
    if (!r || !m.enabled.includes(currency)) return [];
    return [
      {
        currency,
        receive: dec(r.receive).toString(),
        give: dec(r.give ?? r.receive).toString(),
        at: r.effectiveAt.toISOString(),
      },
    ];
  });
}
