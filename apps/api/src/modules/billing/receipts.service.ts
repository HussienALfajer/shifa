// Receipts read and printed (spec A-06 criteria 31, 47; slice A-06-06; contract row «الإيصال»):
// `billing.view` in the receipt's branch, a doctor's own patients only; anything else 404. The
// print data at 58 mm, 80 mm or A5: the invoices' lines (another currency's converted at the
// receipt's rate), what was owed before, the tenders, change, rounding or credit, what is left with
// today's equivalents, and the rates footer. Each print is recorded (not a support session's);
// any print after the first is a copy («نسخة»).

import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { NextInstallment, Receipt, ReceiptPrint, ReceiptWidth } from '@shifa/contracts';
import {
  branch,
  invoiceReduction,
  receipt,
  receiptInvoice,
  receiptPrint,
  type Tx,
  tenant,
} from '@shifa/db';
import { dec, toMinor } from '@shifa/money';
import { and, eq, inArray, lt, lte, or, sql } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { optInInvites } from '../messaging/index.ts';
import { bookedCharts, chartPhones } from '../patients/index.ts';
import { PrintBranding } from '../print/index.ts';
import { creditAsOf } from './credit-store.ts';
import { readReach, type Who } from './invoice-access.ts';
import { ratesFooter } from './invoice-actions.service.ts';
import {
  equivalentsWire,
  findInvoice,
  type InvoiceRow,
  linesOf,
  money,
  moneyOf,
  numberText,
} from './invoices-store.ts';
import { nextOf, planFacts } from './plans-store.ts';
import {
  findReceipt,
  type ReceiptInvoiceRow,
  type ReceiptRow,
  receiptView,
} from './receipts-store.ts';

/** `minor` of an invoice's currency in the receipt's at the stored rate. */
const inReceipt = (minor: bigint, rate: string | null): bigint =>
  rate === null ? minor : toMinor(dec(minor.toString()).times(dec(rate)));

@Injectable()
export class BillingReceiptsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PrintBranding) private readonly branding: PrintBranding,
  ) {}

  read(who: Who, id: string): Promise<Receipt> {
    return this.tenants.run(who.scope, async (tx) =>
      receiptView(tx, await this.#reach(tx, who, id)),
    );
  }

  async print(who: Who, id: string, width: ReceiptWidth): Promise<ReceiptPrint> {
    const { named, ...printed } = await this.#printed(who, id, width);
    return { ...printed, branding: await this.branding.withLogo(who.scope, named) };
  }

  #printed(who: Who, id: string, width: ReceiptWidth) {
    return this.tenants.run(who.scope, async (tx) => {
      const row = await this.#reach(tx, who, id);
      // One print at a time per receipt: only the first is the original.
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext(${row.tenantId}), hashtext(${row.id}))`,
      );
      const view = await receiptView(tx, row);
      const m = await moneyOf(tx, row.tenantId, row.branchId, this.clock);
      const [names] = await tx
        .select({ clinic: tenant.name, branch: branch.name })
        .from(branch)
        .innerJoin(tenant, eq(tenant.id, branch.tenantId))
        .where(eq(branch.id, row.branchId));
      const paid = await this.#paid(tx, row);
      const lines = await linesOf(
        tx,
        paid.map((p) => p.invoice.id),
      );
      const cur = row.currency;
      let before = 0n;
      let after = 0n;
      for (const p of paid) {
        const owed = p.invoice.totalMinor - (await this.#reduced(tx, p.invoice, row)) - p.earlier;
        before += inReceipt(owed, p.link.rate);
        const applied = row.kind === 'refund' ? -p.link.appliedMinor : p.link.appliedMinor;
        after += inReceipt(owed - applied, p.link.rate);
      }
      const chart = (await bookedCharts(tx, [row.patientId])).get(row.patientId);
      const phone = (await chartPhones(tx, [row.patientId])).get(row.patientId);
      const phones = phone === undefined ? [] : [phone];
      const optIn = await optInInvites(tx, row.tenantId, phones, this.clock.now());
      const printLine = (l: Receipt['lines'][number]) => ({
        currency: l.currency,
        amount: l.amount,
        rate: l.rate,
        rateKind: l.rateKind,
        invoiceEquivalent: l.invoiceEquivalent,
        nonCash: l.nonCash,
        reference: l.reference,
      });
      const copy = view.copy ? { printedAt: this.clock.now().toISOString() } : null;
      if (who.principal.support === undefined) {
        await tx.insert(receiptPrint).values({
          tenantId: row.tenantId,
          receiptId: row.id,
          width,
          printedBy: who.scope.userId,
          printedAt: this.clock.now(),
        });
      }
      const clinicName = names?.clinic ?? '';
      return {
        width,
        clinicName,
        named: await this.branding.names(tx, clinicName),
        branchName: names?.branch ?? '',
        timeZone: m.zone,
        title: row.kind === 'payment' ? 'receipt' : row.kind,
        number: view.number,
        provisionalNumber: view.provisionalNumber,
        invoiceNumbers: paid.flatMap((p) => numberText(p.invoice) ?? []),
        at: view.at,
        cashierName: view.cashierName,
        patient: {
          id: row.patientId,
          displayName: chart?.displayName ?? '',
          fileNumber: chart?.fileNumber ?? 0,
        },
        reasonCode: row.reasonCode,
        items: paid.flatMap((p) =>
          lines
            .filter((l) => l.invoiceId === p.invoice.id)
            .map((l) => ({
              name: l.name,
              amount: money(p.invoice.currency, l.totalMinor),
              converted:
                p.link.rate === null
                  ? null
                  : {
                      amount: money(cur, inReceipt(l.totalMinor, p.link.rate)),
                      rate: dec(p.link.rate).toString(),
                    },
            })),
        ),
        total: money(cur, before),
        tenders: view.lines.filter((l) => l.direction === 'in').map(printLine),
        change: view.lines.filter((l) => l.direction === 'out').map(printLine),
        rounding: view.rounding,
        remaining:
          after > 0n
            ? { amount: money(cur, after), equivalents: equivalentsWire(m, cur, after) }
            : null,
        nextInstallment: await this.#nextInstallment(tx, row),
        toCredit: view.toCredit,
        credit: await creditAsOf(tx, row),
        ratesFooter: ratesFooter(m),
        offline: null,
        copy,
        sypDisplay: m.sypDisplay,
        optIn: optIn(phone),
      } satisfies Omit<ReceiptPrint, 'branding'> & { named: object };
    });
  }

  /** The receipt if the member may read it (404 otherwise). */
  async #reach(tx: Tx, who: Who, id: string): Promise<ReceiptRow> {
    const row = await findReceipt(tx, id);
    if (!row) throw new NotFoundException();
    await readReach(tx, who, row);
    return row;
  }

  /** The receipt's invoices, oldest first, with what earlier receipts paid each. */
  async #paid(
    tx: Tx,
    row: ReceiptRow,
  ): Promise<{ link: ReceiptInvoiceRow; invoice: InvoiceRow; earlier: bigint }[]> {
    const links = await tx
      .select()
      .from(receiptInvoice)
      .where(eq(receiptInvoice.receiptId, row.id))
      .orderBy(receiptInvoice.position);
    const ids = links.map((l) => l.invoiceId);
    const earlier = new Map<string, bigint>();
    if (ids.length > 0) {
      const sums = await tx
        .select({
          invoiceId: receiptInvoice.invoiceId,
          // What a refund gave back is owed again.
          total: sql<string>`sum(case when ${receipt.kind} = 'refund' then -${receiptInvoice.appliedMinor} else ${receiptInvoice.appliedMinor} end)`,
        })
        .from(receiptInvoice)
        .innerJoin(receipt, eq(receipt.id, receiptInvoice.receiptId))
        .where(
          and(
            inArray(receiptInvoice.invoiceId, ids),
            or(
              lt(receipt.createdAt, row.createdAt),
              and(eq(receipt.createdAt, row.createdAt), lt(receipt.id, row.id)),
            ),
          ),
        )
        .groupBy(receiptInvoice.invoiceId);
      for (const s of sums) earlier.set(s.invoiceId, BigInt(s.total));
    }
    const out = [];
    for (const link of links) {
      const invoice = await findInvoice(tx, link.invoiceId);
      if (invoice) out.push({ link, invoice, earlier: earlier.get(invoice.id) ?? 0n });
    }
    return out;
  }

  /** What had been taken off the invoice when the receipt was written. */
  async #reduced(tx: Tx, inv: InvoiceRow, row: ReceiptRow): Promise<bigint> {
    if (inv.reducedMinor === 0n) return 0n;
    const [sum] = await tx
      .select({ total: sql<string>`coalesce(sum(${invoiceReduction.amountMinor}), 0)` })
      .from(invoiceReduction)
      .where(
        and(eq(invoiceReduction.invoiceId, inv.id), lte(invoiceReduction.createdAt, row.createdAt)),
      );
    return BigInt(sum?.total ?? 0);
  }

  /** The next installment of a planned invoice this receipt paid (one invoice only). */
  async #nextInstallment(tx: Tx, row: ReceiptRow): Promise<NextInstallment | null> {
    if (row.kind === 'refund') return null;
    const links = await tx
      .select({ invoiceId: receiptInvoice.invoiceId })
      .from(receiptInvoice)
      .where(eq(receiptInvoice.receiptId, row.id));
    const only = links.length === 1 ? links[0] : undefined;
    if (!only) return null;
    const inv = await findInvoice(tx, only.invoiceId);
    if (!inv) return null;
    const m = await moneyOf(tx, inv.tenantId, inv.branchId, this.clock);
    return nextOf(inv, await planFacts(tx, inv, m.today));
  }
}
