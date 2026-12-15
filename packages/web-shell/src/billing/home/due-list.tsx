// «بانتظار الدفع اليوم» on «الحسابات» (slice A-06-10; drawing `A06Rates`; screen contract row of
// `GET /billing/invoices?state=unpaid_today`): today's drafts and unpaid invoices of the branch,
// the amount in the invoice's currency and what it makes now in the others (the server's
// `equivalents`). Each row opens its invoice (A-06-11a): a draft to finish, an issued one with the
// payment dialog at once.
import type { Currency } from '@shifa/money';
import { Badge, Button, Card, EmptyState } from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useUnpaidToday } from '../data.ts';
import { formatMoney } from '../format.ts';
import { InvoiceDrawer, type InvoiceTarget } from '../invoice/drawer.tsx';
import { InvoiceButton } from '../invoice/entry.tsx';
import { CURRENCY_SYMBOL, INVOICE_STATE, useBillingText } from '../text.ts';
import { NewInvoiceDialog } from './new-invoice.tsx';

/** A row the device issued offline has its temporary number (A-06-13, `local-billing.ts`). */
const provisionalOf = (row: object): number | null =>
  'provisionalNumber' in row && typeof row.provisionalNumber === 'number'
    ? row.provisionalNumber
    : null;

const CELL = 'border-b border-border-default px-3 py-2 text-start align-top';

export function DueList({
  tenantId,
  branchId,
  newInvoice = null,
}: {
  tenantId: string;
  branchId: string;
  /** «فاتورة جديدة» for a patient of today, on a device holding today (A-06-13, OD-225). */
  newInvoice?: { branchName: string; zone: string } | null;
}) {
  const text = useBillingText();
  const due = useUnpaidToday(tenantId, branchId);
  const session = useSignedIn();
  // One drawer for the list, outside its rows: a row paid in full leaves the list while the drawer
  // still shows the change to hand back.
  const [opened, setOpened] = useState<InvoiceTarget | null>(null);
  const [choosing, setChoosing] = useState(false);
  const amount = (m: { currency: string; minor: string }) =>
    `${formatMoney(m)} ${text(CURRENCY_SYMBOL[m.currency as Currency])}`;
  const rows = due.data ?? [];
  return (
    <section aria-labelledby="billing-due" className="flex flex-col">
      <Card>
        <div className="flex flex-col gap-3 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 id="billing-due" className="m-0 text-heading-sm leading-heading font-semibold">
                {text('dueTitle')}
              </h2>
              <p className="m-0 text-caption text-text-muted">{text('dueText')}</p>
            </div>
            {newInvoice !== null && (
              <Button
                size="sm"
                startIcon="plus"
                onClick={() => {
                  setChoosing(true);
                }}
              >
                {text('invNew')}
              </Button>
            )}
          </div>
          {due.isSuccess && rows.length === 0 ? (
            <EmptyState art="star" title={text('dueNone')} description={text('dueNoneText')} />
          ) : (
            <table className="w-full border-collapse text-data">
              <thead>
                <tr className="text-caption text-text-muted">
                  <th className={CELL}>{text('duePatient')}</th>
                  <th className={CELL}>{text('dueAmount')}</th>
                  <th className={CELL}>{text('dueEquivalent')}</th>
                  <th className={CELL}>{text('dueState')}</th>
                  <th className={CELL}>
                    <span className="sr-only">{text('dueAction')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className={CELL}>
                      <div className="flex flex-col">
                        <span className="font-semibold">{row.patient.displayName}</span>
                        <span className="text-caption text-text-muted">
                          {row.number !== null
                            ? text('dueNumber', { number: row.number })
                            : provisionalOf(row) !== null
                              ? text('invProvisional', { number: provisionalOf(row) })
                              : text('dueDraft')}
                          {row.doctor.name === null ? '' : ` · ${row.doctor.name}`}
                        </span>
                      </div>
                    </td>
                    <td className={`${CELL} font-semibold tabular-nums`}>
                      <bdi>{amount(row.balance)}</bdi>
                    </td>
                    <td className={`${CELL} text-text-muted tabular-nums`}>
                      {row.equivalents.items.length === 0
                        ? text('dueNoEquivalent')
                        : row.equivalents.items.map((e) => (
                            <bdi key={e.currency} className="block">
                              {amount(e)}
                            </bdi>
                          ))}
                    </td>
                    <td className={CELL}>
                      <Badge tone={row.state === 'draft' ? 'neutral' : 'warning'}>
                        {text(INVOICE_STATE[row.state])}
                      </Badge>
                    </td>
                    <td className={CELL}>
                      <InvoiceButton
                        tenantId={tenantId}
                        size="sm"
                        label={row.state === 'draft' ? 'invEntry' : 'invPay'}
                        target={{ kind: 'read', invoiceId: row.id, pay: row.state !== 'draft' }}
                        onOpen={setOpened}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
      {choosing && newInvoice !== null && (
        <NewInvoiceDialog
          branchId={branchId}
          branchName={newInvoice.branchName}
          zone={newInvoice.zone}
          onOpen={(target) => {
            setChoosing(false);
            setOpened(target);
          }}
          onClose={() => {
            setChoosing(false);
          }}
        />
      )}
      {opened !== null && session !== undefined && (
        <InvoiceDrawer
          tenantId={tenantId}
          session={session}
          target={opened}
          onClose={() => {
            setOpened(null);
          }}
        />
      )}
    </section>
  );
}
