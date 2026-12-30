// After an agreement (slice B-02-08; design/screens/dental-plans/agree-done): which invoices went out, and
// what is left to do now: take the first payment and print what was agreed.
import { Button, Callout } from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { fullDate } from '../../appointments/time.ts';
import { InvoiceDrawer } from '../../billing/invoice/drawer.tsx';
import type { Invoice } from '../../billing/invoice-data.ts';
import { useBillingPrint } from '../../billing/print/use-print.tsx';
import { Line } from '../plans/ask.tsx';
import type { PlanWords } from '../plans/place.ts';
import { Box, useArrival } from './box.tsx';
import { useInvoices } from './invoices.ts';
import { both, type ChargingText } from './words.ts';

const down = (i: Invoice) => BigInt(i.plan?.downPayment.amount.minor ?? 0);

export function AgreementDone({
  agreed,
  tenantId,
  text,
  money,
  onChanged,
  onBack,
}: {
  /** As they were issued. */
  agreed: readonly Invoice[];
  tenantId: string;
  text: ChargingText;
  money: PlanWords['money'];
  /** An invoice was open: the plan is read again. */
  onChanged: () => Promise<void>;
  onBack: () => void;
}) {
  const top = useArrival<HTMLDivElement>();
  const session = useSignedIn();
  const prints = useBillingPrint();
  const [paying, setPaying] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const [isLost, setLost] = useState(false);
  const read = useInvoices(
    tenantId,
    agreed.map((i) => i.id),
    false,
  );
  // As a payment left them; before the first one, as they were issued.
  const invoices = agreed.map((i) => read.invoices.find((r) => r.id === i.id) ?? i);
  const waits = invoices.filter((i) => down(i) > 0n && BigInt(i.totals.paid.minor) < down(i));
  const first = invoices.flatMap((i) => i.plan?.installments[0]?.dueDate ?? []).toSorted()[0] ?? '';
  const print = async () => {
    setLost(false);
    setPrinting(true);
    let printed = true;
    for (const { id } of invoices) printed = (await prints.invoice(id, true)) && printed;
    setPrinting(false);
    setLost(!printed);
  };
  const worth = invoices.map((i) =>
    text('invoiceWorth', { number: i.number ?? '', amount: money(i.totals.total) }),
  );
  const [next] = waits;
  return (
    <div data-testid="agreement-done" className="flex min-w-0 flex-col gap-4">
      <div ref={top} tabIndex={-1} role="status" className="scroll-mt-24 outline-none">
        <Callout tone="success" title={text('agreedTitle', { count: invoices.length })}>
          {text('agreedText', { invoices: both(worth) })}
        </Callout>
      </div>
      <Box level={3} title={text('leftNow')}>
        <Line icon="wallet-money">
          {next === undefined
            ? text(invoices.some((i) => down(i) > 0n) ? 'downTaken' : 'noDown', {
                date: fullDate(first),
              })
            : text('takeDown', {
                amount: both(
                  waits.flatMap((i) => (i.plan ? [money(i.plan.downPayment.amount)] : [])),
                ),
              })}
        </Line>
        {isLost && <Callout tone="danger">{text('printLost')}</Callout>}
        <div className="flex flex-wrap gap-2">
          {next !== undefined && (
            <Button
              variant="primary"
              size="lg"
              startIcon="wallet-money"
              onClick={() => {
                setPaying(next.id);
              }}
            >
              {text('payDown')}
            </Button>
          )}
          <Button startIcon="printer" loading={printing} onClick={() => void print()}>
            {text('printAgreement')}
          </Button>
          <Button variant="ghost" onClick={onBack}>
            {text('backToPlan')}
          </Button>
        </div>
      </Box>
      {paying !== null && session !== undefined && (
        <InvoiceDrawer
          tenantId={tenantId}
          session={session}
          target={{ kind: 'read', invoiceId: paying, pay: true }}
          onClose={() => {
            setPaying(null);
            void onChanged();
          }}
        />
      )}
    </div>
  );
}
