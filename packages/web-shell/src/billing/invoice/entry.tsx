// Where the invoice drawer opens from (slice A-06-11a): A-04's appointment detail, A-03's chart and
// «بانتظار الدفع اليوم» each draw this button, which opens the same drawer over their page. It is
// drawn for `billing.charge` outside a support session (a doctor's `billing.view` reads invoices
// where they already show, never opens one); the queue card's button waits for OD-219.
import { Button, type ButtonVariant } from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useDoctors } from '../../patients/data.ts';
import { invoiceAccess } from '../invoice-data.ts';
import { useBillingText } from '../text.ts';
import { InvoiceDrawer, type InvoiceTarget } from './drawer.tsx';

/**
 * The chart's «فاتورة»: the draft needs a doctor, chosen in the drawer from the clinic's treating
 * doctors; the branch is the session's.
 */
export function ChartInvoiceButton({
  tenantId,
  patientId,
}: {
  tenantId: string;
  patientId: string;
}) {
  const session = useSignedIn();
  const allowed = session !== undefined && invoiceAccess(session).charge;
  const doctors = useDoctors(tenantId, allowed).data;
  if (!allowed || session.branchId === null) return null;
  return (
    <InvoiceButton
      tenantId={tenantId}
      target={{
        kind: 'open',
        patientId,
        branchId: session.branchId,
        doctorMemberId: null,
        doctors: doctors ?? [],
      }}
    />
  );
}

export function InvoiceButton({
  tenantId,
  target,
  label = 'invEntry',
  variant = 'secondary',
  size,
  onOpen,
}: {
  tenantId: string;
  target: InvoiceTarget;
  label?: 'invEntry' | 'invPay';
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  /**
   * A list whose rows leave it once paid hosts the drawer itself, outside the row, so paying the
   * whole balance does not take the drawer (and the change to hand back) away with the row.
   */
  onOpen?: (target: InvoiceTarget) => void;
}) {
  const text = useBillingText();
  const session = useSignedIn();
  const [open, setOpen] = useState(false);
  if (session === undefined || !invoiceAccess(session).charge) return null;
  return (
    <>
      <Button
        variant={variant}
        {...(size === undefined ? {} : { size })}
        startIcon="wallet-money"
        onClick={() => {
          if (onOpen === undefined) setOpen(true);
          else onOpen(target);
        }}
      >
        {text(label)}
      </Button>
      {open && (
        <InvoiceDrawer
          tenantId={tenantId}
          session={session}
          target={target}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
