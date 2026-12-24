// A receipt opened from a report's row (slice A-12-05; spec A-12 criteria 5, 52): what it took and
// gave in each currency, the invoices it paid and its print. Reading it records nothing; a print of
// it does, and is «نسخة». A support session reads only.
import type { Schemas } from '@shifa/api-client-ts';
import { Button, Callout, Dialog, DialogActions, DialogContent, SkeletonText } from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { QUIET, useBillingContext } from '../../billing/data.ts';
import { useBillingPrint } from '../../billing/print/use-print.tsx';
import { useShell } from '../../providers.tsx';
import { reportsKey } from '../data.ts';
import { dayIn, dayText, moneyText, timeIn } from '../format.ts';
import { type ReportsPlace, useWords } from '../frame.tsx';

type Receipt = Schemas['Receipt'];

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt>{label}</dt>
      <dd className="m-0 font-medium tabular-nums">{children}</dd>
    </div>
  );
}

function Body({
  receipt,
  zone,
  onInvoice,
}: {
  receipt: Receipt;
  zone: string;
  onInvoice: (id: string) => void;
}) {
  const words = useWords();
  const { text } = words;
  const { lines, rounding, toCredit, invoiceIds, cashierName, at } = receipt;
  const zero = (m: Schemas['Money'] | null) => m === null || /^-?0+$/.test(m.minor);
  return (
    <>
      <p className="m-0 text-caption leading-body text-text-muted tabular-nums">
        {[
          text('receiptAt', { day: dayText(dayIn(at, zone)), time: timeIn(at, zone) }),
          ...(cashierName === null ? [] : [text('receiptCashier', { name: cashierName })]),
        ].join(' · ')}
      </p>
      <dl className="m-0 flex flex-col gap-2 text-data leading-body">
        {lines.map((line, index) => (
          // The lines of one receipt never change.
          <Line
            key={`${line.currency}${String(index)}`}
            label={text(line.direction === 'in' ? 'receiptIn' : 'receiptOut')}
          >
            {moneyText(words, line.amount)}
          </Line>
        ))}
        {rounding !== null && !zero(rounding) && (
          <Line label={text('receiptRounding')}>{moneyText(words, rounding)}</Line>
        )}
        {toCredit !== null && !zero(toCredit) && (
          <Line label={text('receiptCredit')}>{moneyText(words, toCredit)}</Line>
        )}
      </dl>
      {invoiceIds.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {invoiceIds.map((id, index) => (
            <Button
              key={id}
              size="sm"
              variant="secondary"
              startIcon="file-text"
              onClick={() => {
                onInvoice(id);
              }}
            >
              {invoiceIds.length === 1
                ? text('receiptInvoice')
                : text('receiptInvoiceN', { n: String(index + 1) })}
            </Button>
          ))}
        </div>
      )}
    </>
  );
}

export function ReceiptDialog({
  place,
  id,
  zone,
  onInvoice,
  onClose,
}: {
  place: ReportsPlace;
  id: string;
  zone: string;
  onInvoice: (id: string) => void;
  onClose: () => void;
}) {
  const { text } = useWords();
  const { shell } = useShell();
  const prints = useBillingPrint();
  const [failed, setFailed] = useState(false);
  const { tenantId, access, session } = place;
  const read = useQuery({
    queryKey: [...reportsKey(tenantId), 'receipt', id],
    queryFn: async ({ signal }) => {
      const { data } = await shell.api.GET('/billing/receipts/{id}', {
        params: { path: { id } },
        signal,
      });
      if (!data) throw new Error('GET /billing/receipts/{id} failed');
      return data;
    },
    ...QUIET,
  });
  const branchId = read.data?.branchId ?? session.branchId ?? '';
  const context = useBillingContext(tenantId, branchId, read.data !== undefined && !access.support);
  const number = read.data?.number ?? null;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={number === null ? text('receiptUnnumbered') : text('receiptTitle', { n: number })}
        closeLabel={text('close')}
        className="w-(--shifa-size-command)"
      >
        <div className="flex flex-col gap-4">
          {read.data ? (
            <Body receipt={read.data} zone={zone} onInvoice={onInvoice} />
          ) : read.isError ? (
            <Callout
              tone="danger"
              title={text('receiptError')}
              action={
                <Button size="sm" variant="secondary" onClick={() => void read.refetch()}>
                  {text('retry')}
                </Button>
              }
            >
              {text('rowsErrorText')}
            </Callout>
          ) : (
            <SkeletonText lines={4} />
          )}
          {failed && <Callout tone="danger">{text('receiptPrintFailed')}</Callout>}
          <DialogActions>
            <Button variant="ghost" onClick={onClose}>
              {text('cancel')}
            </Button>
            {read.data && !access.support && (
              <Button
                variant="secondary"
                startIcon="printer"
                onClick={async () => {
                  setFailed(false);
                  const width = context.data?.receiptWidth ?? '80';
                  setFailed(!(await prints.receipt(id, width)));
                }}
              >
                {text('receiptPrint')}
              </Button>
            )}
          </DialogActions>
        </div>
      </DialogContent>
    </Dialog>
  );
}
