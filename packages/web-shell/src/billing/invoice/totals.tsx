// «المجموع» and «الدفعات» in the invoice drawer (slice A-06-11a; drawing `A06Invoice`; criteria 13,
// 14, 18; gaps 11, 28; improvement 5; OD-217, OD-218): the totals with today's equivalents and the
// rates' time in the branch's zone, the patient's credit, the earlier open balance (this branch's
// joins «إصدار ودفع», another branch's is named only), the payments (credit spent and deposits as
// rows of their own), the plan's installments read only, and a voided invoice's reason and
// replacement.
import { Badge, Button, Callout } from '@shifa/ui';
import { dayIn, fullDate } from '../../appointments/time.ts';
import { useChargingText } from '../../clinical/charging/words.ts';
import { shortDay, timeIn } from '../format.ts';
import type { Invoice } from '../invoice-data.ts';
import { CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import { amountText, equivalentsText, paymentRow } from './view.ts';

const ROW = 'flex items-baseline justify-between gap-4';

export function InvoiceTotals({ inv, timeZone }: { inv: Invoice; timeZone: string }) {
  const text = useBillingText();
  const t = inv.totals;
  const issued = inv.state !== 'draft';
  const charging = useChargingText();
  const isReduced = inv.reductions.length > 0;
  const rows: { k: string; v: string; strong?: boolean }[] = [];
  if (t.discount.minor !== '0') {
    rows.push({ k: text('invSubtotal'), v: amountText(text, t.subtotal) });
    rows.push({ k: text('invDiscountTotal'), v: amountText(text, t.discount) });
  }
  rows.push({
    k: isReduced
      ? charging('totalIssued')
      : text(inv.state === 'voided' ? 'invTotalVoided' : 'invTotal'),
    v: amountText(text, t.total),
    strong: !isReduced,
  });
  for (const r of inv.reductions)
    rows.push({
      k: charging('reductionOn', { number: r.number, date: fullDate(dayIn(r.at, timeZone)) }),
      v: charging('minus', { amount: amountText(text, r.total) }),
    });
  if (isReduced) rows.push({ k: charging('totalNow'), v: amountText(text, inv.due), strong: true });
  if (issued || t.paid.minor !== '0') {
    rows.push({ k: text(issued ? 'invPaid' : 'invPaidDeposit'), v: amountText(text, t.paid) });
    if (inv.state !== 'voided') {
      rows.push({
        k: text(issued ? 'invBalance' : 'invBalanceAtIssue'),
        v: amountText(text, t.balance),
        strong: true,
      });
    }
  }
  const eq =
    inv.state === 'paid' || inv.state === 'voided' ? null : equivalentsText(text, inv, timeZone);
  return (
    <section aria-labelledby="inv-totals" className="flex flex-col gap-2">
      <h3 id="inv-totals" className="m-0 text-body font-semibold">
        {text('invTotals')}
      </h3>
      <dl
        aria-labelledby="inv-totals"
        className="m-0 flex flex-col gap-1 rounded-control bg-bg-surface-raised px-4 py-3 text-data"
      >
        {rows.map((r) => (
          <div key={r.k} className={ROW}>
            <dt className={r.strong ? 'font-semibold' : 'text-text-muted'}>{r.k}</dt>
            <dd className={`m-0 tabular-nums ${r.strong ? 'font-semibold' : ''}`}>
              <bdi>{r.v}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      {/* Kept on this device without a connection, it does not say why. */}
      {inv.reductions
        .filter((r) => r.reason !== '')
        .map((r) => (
          <span key={r.id} className="text-caption text-text-muted">
            {charging('reductionWhy', { number: r.number, reason: r.reason })}
          </span>
        ))}
      {eq !== null && <span className="text-caption text-text-muted">{eq}</span>}
    </section>
  );
}

/** The callouts above the lines: credit, the earlier open balance. */
export function InvoiceNotices({ inv }: { inv: Invoice }) {
  const text = useBillingText();
  const credit = inv.patientCredit;
  const here = inv.openBalanceElsewhere.filter((o) => o.branchId === inv.branchId);
  const there = inv.openBalanceElsewhere.filter((o) => o.branchId !== inv.branchId);
  const ref = (o: Invoice['openBalanceElsewhere'][number]) =>
    text('invOpenRef', { number: o.number ?? '', amount: amountText(text, o.balance) });
  return (
    <>
      {credit !== null &&
        credit.minor !== '0' &&
        inv.state !== 'voided' &&
        inv.state !== 'paid' && (
          <Callout tone="info" title={text('invCreditTitle', { amount: amountText(text, credit) })}>
            {text('invCreditText')}
          </Callout>
        )}
      {here.length > 0 && inv.state !== 'voided' && (
        <Callout tone="warning" title={text('invOpenHereTitle', { count: here.length })}>
          {`${here.map(ref).join(' · ')} ${text('invOpenHereText')}`}
        </Callout>
      )}
      {there.length > 0 && inv.state !== 'voided' && (
        <Callout tone="info" title={text('invOpenThereTitle', { count: there.length })}>
          {there
            .map((o) => text('invOpenThereRef', { ref: ref(o), branch: o.branchName }))
            .join(' · ')}
        </Callout>
      )}
    </>
  );
}

export function InvoicePayments({ inv, timeZone }: { inv: Invoice; timeZone: string }) {
  const text = useBillingText();
  const installments = inv.plan?.installments.filter((i) => i.state !== 'paid') ?? [];
  if (inv.payments.length === 0 && installments.length === 0) return null;
  return (
    <section aria-labelledby="inv-payments" className="flex flex-col gap-2">
      <h3 id="inv-payments" className="m-0 text-body font-semibold">
        {text('invPayments')}
      </h3>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {inv.payments.map((p) => {
          const row = paymentRow(text, p, timeZone);
          return (
            <li
              key={`${p.receiptId}-${p.kind}`}
              data-slot="invoice-payment"
              data-kind={p.kind}
              className="flex items-baseline gap-3 border-b border-border-default py-1 text-data"
            >
              <span className="flex-1">{row.title}</span>
              <b className="tabular-nums">
                <bdi>{row.amount}</bdi>
              </b>
            </li>
          );
        })}
        {installments.map((i) => (
          <li
            key={i.id}
            data-slot="invoice-installment"
            className="flex items-baseline gap-3 border-b border-dashed border-border-default py-1 text-data text-text-muted"
          >
            <span className="flex-1">
              {text(i.state === 'overdue' ? 'invInstallmentOverdue' : 'invInstallment', {
                date: shortDay(i.dueDate),
                days: i.overdueDays,
              })}
            </span>
            <b className="tabular-nums">
              <bdi>{amountText(text, i.amount)}</bdi>
            </b>
          </li>
        ))}
      </ul>
      {installments.length > 0 && (
        <span className="text-caption text-text-muted">
          {text('invPlanNote', { symbol: text(CURRENCY_SYMBOL[inv.currency]) })}
        </span>
      )}
    </section>
  );
}

const VOID_WORD = {
  wrong_service: 'invVoidWrongService',
  wrong_patient: 'invVoidWrongPatient',
  wrong_doctor: 'invVoidWrongDoctor',
  duplicate: 'invVoidDuplicate',
  other: 'invVoidOther',
} as const;

export function VoidBox({
  inv,
  timeZone,
  onReplacement,
}: {
  inv: Invoice;
  timeZone: string;
  onReplacement: (id: string) => void;
}) {
  const text = useBillingText();
  const v = inv.voided;
  if (v === null) return null;
  return (
    <div
      data-slot="invoice-voided"
      className="flex flex-col gap-2 rounded-control border border-border-default bg-bg-surface-raised px-4 py-3"
    >
      <div className="flex items-center gap-2">
        <Badge tone="neutral">{text('stateVoided')}</Badge>
        <strong className="text-data">
          {text('invVoidedAt', {
            time: timeIn(v.at, timeZone),
            name: v.byName ?? '',
          })}
        </strong>
      </div>
      <span className="text-caption">
        {text('invVoidReason', { reason: text(VOID_WORD[v.reasonCode]) })}
        {v.note === null ? '' : ` · ${v.note}`}
      </span>
      {v.replacedById !== null && (
        <div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              if (v.replacedById !== null) onReplacement(v.replacedById);
            }}
          >
            {text('invOpenReplacement')}
          </Button>
        </div>
      )}
    </div>
  );
}
