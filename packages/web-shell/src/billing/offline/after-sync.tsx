// «بعد المزامنة» for the billing (slice A-06-13; drawing `A06Sync` `results`; spec A-06 criteria
// 28, 48; gaps 37–39; contract row "After sync"): the rows of `offline/after-sync-billing.ts` in
// the drawn groups on A-05's page. «إعادة طباعة» prints the server's invoice or receipt by the id
// the result names (`created`), with its final number; «إعادة طباعة الإيصالات المتغيّرة (n)»
// prints every final receipt; «استرداد الزيادة» gives the patient's credit back in cash
// (`RefundDialog` with the `patientId` target); «فتح صندوقي» goes to the drawer. Names come from the
// invoice the device showed with the change (the store; nothing is read again for them).
import { Button, RecordList, type RecordListItem } from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useWorkingBranch } from '../../appointments/branch.ts';
import { dayClock, todayIn, wallClock } from '../../appointments/time.ts';
import {
  type BillingRow,
  billingGroups,
  type ConflictCode,
  changedReceipts,
} from '../../offline/after-sync-billing.ts';
import { useOffline } from '../../offline/use-offline.tsx';
import { accountAccess } from '../account-data.ts';
import { useBillingContext } from '../data.ts';
import { amountText } from '../invoice/view.ts';
import { useInvoice } from '../invoice-data.ts';
import { cashUnits, wireMinor } from '../pay/amounts.ts';
import { useBillingPrint } from '../print/use-print.tsx';
import { RefundDialog } from '../refund/refund-dialog.tsx';
import { type BillingText, useBillingText } from '../text.ts';
import { shownPatient } from './pending.tsx';

type Key = Parameters<BillingText>[0];

const CONFLICT: Record<string, readonly [Key, Key]> = {
  refund_exceeds_paid: ['syncRefundExceedsBadge', 'syncRefundExceedsText'],
  invoice_voided_online: ['syncVoidedBadge', 'syncVoidedText'],
  session_past_day: ['syncPastDayBadge', 'syncPastDayText'],
  session_closed: ['syncClosedBadge', 'syncClosedText'],
  allocated_oldest: ['syncPlanBadge', 'syncPlanText'],
  credit_gone: ['syncCreditGoneBadge', 'syncCreditGoneText'],
};
/** The conflicts that touched the drawer: «فتح صندوقي». */
const DRAWER: ReadonlySet<ConflictCode> = new Set([
  'refund_exceeds_paid',
  'invoice_voided_online',
  'session_past_day',
  'session_closed',
]);
const WHAT: Record<BillingRow['what'], Key> = {
  invoice: 'syncWhatInvoice',
  receipt: 'syncWhatReceipt',
  refund: 'syncWhatRefund',
};
const FINAL: Record<BillingRow['what'], Key> = {
  invoice: 'syncFinalInvoice',
  receipt: 'syncFinalReceipt',
  refund: 'syncFinalRefund',
};

const nameOf = (text: BillingText, row: BillingRow) => shownPatient(text, row.stored);

export function BillingAfterSync({
  rows,
  onReview,
  onRefunded,
}: {
  rows: readonly BillingRow[];
  onReview: (row: BillingRow) => Promise<void>;
  /** The excess of the row was given back: reviewed at once, or a second press pays it again. */
  onRefunded: (row: BillingRow) => Promise<void>;
}) {
  const text = useBillingText();
  const navigate = useNavigate();
  const session = useSignedIn();
  const offline = useOffline();
  const tenantId = session?.tenantId ?? '';
  const branchId = useWorkingBranch() ?? '';
  const zone = offline.local?.day.timeZone ?? 'UTC';
  const today = offline.local?.day.date ?? todayIn(zone);
  const width = useBillingContext(tenantId, branchId).data?.receiptWidth ?? '80';
  const prints = useBillingPrint();
  const [failed, setFailed] = useState(false);
  const [refunding, setRefunding] = useState<Extract<BillingRow, { kind: 'twice' }> | null>(null);
  const groups = billingGroups(rows);
  const receipts = changedReceipts(rows);

  const reprint = async (list: readonly BillingRow[]) => {
    let ok = true;
    for (const row of list) {
      if (row.what === 'invoice') {
        if (row.invoiceId !== null) ok = (await prints.invoice(row.invoiceId, false)) && ok;
      } else if (row.receiptId !== null) {
        ok = (await prints.receipt(row.receiptId, width)) && ok;
      }
    }
    setFailed(!ok);
  };

  const times = (row: BillingRow) => ({
    text: text('syncTimes', {
      device: dayClock(row.stored.command.deviceTime, zone, today),
      server: dayClock(row.stored.at, zone, today),
    }),
    kind: 'muted' as const,
  });
  const tools = (row: BillingRow) => [
    { icon: 'check' as const, label: text('syncReviewed'), onClick: () => void onReview(row) },
  ];
  const titled = (row: BillingRow) =>
    [text(WHAT[row.what], { number: row.provisional ?? '' }), nameOf(text, row)].join(' · ');

  const finalItem = (row: Extract<BillingRow, { kind: 'final' }>): RecordListItem => {
    const inv = row.stored.view.billing?.invoices[0] ?? null;
    const receipt = row.stored.view.billing?.receipt ?? null;
    const paidIn = receipt?.lines.filter((l) => l.direction === 'in') ?? [];
    const detail =
      row.what === 'invoice' && inv
        ? [inv.doctor.name, amountText(text, inv.totals.total)].filter(Boolean).join(' · ')
        : paidIn.length > 0
          ? text('syncPaid', {
              amount: paidIn.map((l) => amountText(text, l.amount)).join(' و'),
            })
          : null;
    const canPrint = row.what === 'invoice' ? row.invoiceId !== null : row.receiptId !== null;
    return {
      id: row.key,
      title: nameOf(text, row),
      details: detail ? [{ text: detail }] : [],
      cells: [
        { text: text(FINAL[row.what], { from: row.provisional ?? '', to: row.to }) },
        times(row),
      ],
      ...(canPrint
        ? {
            action: {
              label: text('syncReprint'),
              variant: 'secondary' as const,
              onClick: () => void reprint([row]),
            },
          }
        : {}),
      tools: tools(row),
    };
  };

  const twiceItem = (row: Extract<BillingRow, { kind: 'twice' }>): RecordListItem => {
    const number = row.invoice?.number ?? null;
    return {
      id: row.key,
      title: [
        number === null
          ? text('syncWhatInvoice', { number: row.invoice?.provisionalNumber ?? '' })
          : text('syncWhatInvoiceFinal', { number }),
        nameOf(text, row),
      ].join(' · '),
      icon: 'warning',
      details: [
        { badge: text('syncTwiceBadge'), tone: 'warning' },
        {
          text:
            row.credit === null
              ? text('syncTwiceTextNone')
              : text('syncTwiceText', { amount: amountText(text, row.credit) }),
        },
      ],
      cells: [times(row)],
      ...(row.invoiceId !== null && session && accountAccess(session).refund
        ? {
            action: {
              label: text('syncRefundExcess'),
              variant: 'secondary' as const,
              onClick: () => {
                setRefunding(row);
              },
            },
          }
        : {}),
      tools: tools(row),
    };
  };

  const conflictItem = (row: Extract<BillingRow, { kind: 'billing_conflict' }>): RecordListItem => {
    const [badge, words] = CONFLICT[row.code] ?? ['syncOtherBadge', 'syncOtherText'];
    const d = row.detail;
    const by = d?.byName ?? null;
    const who = by === null ? null : [by, d?.at ? wallClock(d.at, zone) : ''].join(' ').trim();
    return {
      id: row.key,
      title: titled(row),
      icon: 'warning',
      details: [
        { badge: text(badge), tone: 'warning' },
        {
          text: [
            who,
            text(words),
            row.owed && text('syncOwed', { amount: amountText(text, row.owed) }),
          ]
            .filter(Boolean)
            .join(' · '),
        },
      ],
      cells: [times(row)],
      ...(DRAWER.has(row.code)
        ? {
            action: {
              label: text('syncOpenDrawer'),
              variant: 'secondary' as const,
              onClick: () => {
                void navigate({ to: '/billing/drawer' });
              },
            },
          }
        : {}),
      tools: tools(row),
    };
  };

  const infoItem = (row: Extract<BillingRow, { kind: 'info' }>): RecordListItem => ({
    id: row.key,
    title: text(row.code === 'rate_superseded' ? 'syncRateTitle' : 'syncServiceTitle'),
    icon: 'info',
    details: [
      { text: titled(row) },
      { text: text(row.code === 'rate_superseded' ? 'syncRateText' : 'syncServiceText') },
    ],
    cells: [times(row)],
    tools: tools(row),
  });

  const section = (id: string, title: string, items: RecordListItem[]) =>
    items.length === 0 ? null : (
      <section aria-labelledby={id} className="flex flex-col gap-2">
        <h3 id={id} className="m-0 text-heading-sm">
          {title}
        </h3>
        <RecordList aria-label={title} layout="stack" size="sm" items={items} />
      </section>
    );

  const list = rows.length > 0 && (
    <div data-testid="after-sync-billing" className="flex flex-col gap-3">
      {receipts.length > 0 && (
        <div>
          <Button variant="primary" startIcon="printer" onClick={() => void reprint(receipts)}>
            {text('syncReprintAll', { count: receipts.length })}
          </Button>
        </div>
      )}
      {failed && <p className="m-0 text-data text-text-danger">{text('syncReprintFailed')}</p>}
      {section(
        'sync-finals',
        text('syncFinals', { count: groups.finals.length }),
        groups.finals.map(finalItem),
      )}
      {section(
        'sync-twice',
        text('syncTwice', { count: groups.twice.length }),
        groups.twice.map(twiceItem),
      )}
      {section(
        'sync-conflicts',
        text('syncConflicts', { count: groups.conflicts.length }),
        groups.conflicts.map(conflictItem),
      )}
      {section(
        'sync-infos',
        text('syncInfos', { count: groups.infos.length }),
        groups.infos.map(infoItem),
      )}
      <p className="m-0 text-caption text-text-muted">{text('syncLine')}</p>
    </div>
  );
  // The saved refund's receipt stays open after its row, maybe the last one, is reviewed.
  return (
    <>
      {list}
      {refunding?.invoiceId && (
        <CreditRefund
          tenantId={tenantId}
          invoiceId={refunding.invoiceId}
          excess={refunding.credit}
          onSaved={() => void onRefunded(refunding)}
          onClose={() => {
            setRefunding(null);
          }}
        />
      )}
    </>
  );
}

/**
 * «استرداد الزيادة»: the invoice read for the patient, the refund from their credit, starting at
 * the row's excess rounded down to the cash unit (the rest of their credit is theirs to keep).
 */
function CreditRefund({
  tenantId,
  invoiceId,
  excess,
  onSaved,
  onClose,
}: {
  tenantId: string;
  invoiceId: string;
  excess: Extract<BillingRow, { kind: 'twice' }>['credit'];
  onSaved: () => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const inv = useInvoice(tenantId, invoiceId).data;
  const context = useBillingContext(tenantId, inv?.branchId ?? '', inv !== undefined).data;
  if (!inv || !context) return null;
  const minor = excess === null ? null : wireMinor(excess.minor);
  const unit = excess === null ? 1n : cashUnits(context)[excess.currency];
  const rest = minor === null ? 0n : minor % unit;
  const note =
    excess === null || rest === 0n
      ? null
      : text('refundExcessRest', {
          excess: amountText(text, excess),
          rest: amountText(text, { currency: excess.currency, minor: rest.toString() }),
        });
  return (
    <RefundDialog
      tenantId={tenantId}
      inv={inv}
      allowed
      fromCredit={{ excess: minor === null ? null : minor - rest, note }}
      onSaved={onSaved}
      onClose={onClose}
    />
  );
}
