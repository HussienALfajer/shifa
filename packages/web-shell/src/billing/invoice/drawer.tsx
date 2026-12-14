// The invoice drawer (slice A-06-11a; drawing `A06Invoice`; screen contract row «الفاتورة»): the
// wide Drawer over the appointment, the chart or «بانتظار الدفع اليوم». Opened for a patient it
// opens the draft first (`opening.tsx`); opened for an invoice it reads it. Every edit saves at once; a change on another device is
// drawn at once with who made it (improvement 7). Paying opens the payment dialog over it.
import { Badge, Button, Callout } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import type { SessionView } from '../../session.ts';
import { useBillingContext } from '../data.ts';
import {
  type Invoice,
  InvoiceReadError,
  invoiceAccess,
  useBranchServices,
  useFrequent,
  useInvoice,
  useInvoiceSignal,
} from '../invoice-data.ts';
import { PayDialog } from '../pay/dialog.tsx';
import { INVOICE_STATE, useBillingText } from '../text.ts';
import { blocksIssue, CurrencyAndDiscount } from './discount.tsx';
import { InvoiceFooter, type PayMode } from './footer.tsx';
import { InvoiceLines } from './lines.tsx';
import { Frame, type InvoiceTarget, Loading, Opening } from './opening.tsx';
import { InvoiceNotices, InvoicePayments, InvoiceTotals, VoidBox } from './totals.tsx';
import { type Problem, useInvoiceEditor } from './use-editor.ts';
import { STATE_TONE, titleOf } from './view.ts';

export type { InvoiceTarget } from './opening.tsx';

export interface InvoiceDrawerProps {
  tenantId: string;
  session: SessionView;
  target: InvoiceTarget;
  onClose: () => void;
}

export function InvoiceDrawer({ tenantId, session, target, onClose }: InvoiceDrawerProps) {
  const [id, setId] = useState<string | null>(target.kind === 'read' ? target.invoiceId : null);
  if (id === null && target.kind === 'open') {
    return <Opening tenantId={tenantId} target={target} onOpened={setId} onClose={onClose} />;
  }
  return (
    <Loaded
      tenantId={tenantId}
      session={session}
      id={id ?? ''}
      payFirst={target.kind === 'read' && target.pay === true}
      onOpen={setId}
      onClose={onClose}
    />
  );
}

function Loaded({
  tenantId,
  session,
  id,
  payFirst,
  onOpen,
  onClose,
}: {
  tenantId: string;
  session: SessionView;
  id: string;
  payFirst: boolean;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const query = useInvoice(tenantId, id);
  useInvoiceSignal(tenantId, id);
  const inv = query.data;
  if (inv === undefined) {
    const missing = query.error instanceof InvoiceReadError && query.error.status === 404;
    return (
      <Frame title={text('invTitle')} onClose={onClose}>
        {query.isError ? (
          <Callout tone="danger" data-kind={missing ? 'notFound' : 'readFailed'}>
            {text(missing ? 'invNotFound' : 'invReadFailed')}
          </Callout>
        ) : (
          <Loading />
        )}
      </Frame>
    );
  }
  return (
    <InvoiceBody
      // Another invoice («الفاتورة البديلة») starts with its own commands (security review N2).
      key={inv.id}
      tenantId={tenantId}
      session={session}
      inv={inv}
      payFirst={payFirst}
      onOpen={onOpen}
      onClose={onClose}
    />
  );
}

function InvoiceBody({
  tenantId,
  session,
  inv,
  payFirst,
  onOpen,
  onClose,
}: {
  tenantId: string;
  session: SessionView;
  inv: Invoice;
  payFirst: boolean;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const access = invoiceAccess(session);
  const ctx = useBillingContext(tenantId, inv.branchId).data;
  const editor = useInvoiceEditor(tenantId, inv);
  const draft = inv.state === 'draft';
  const editable = draft && access.charge;
  const services = useBranchServices(tenantId, inv.branchId, editable).data ?? [];
  const frequent = useFrequent(tenantId, inv.branchId, inv.doctor.memberId, editable).data ?? [];
  const canPay = ctx?.session?.state === 'open';
  const payable = inv.state === 'issued' || inv.state === 'partly_paid';
  const [paying, setPaying] = useState<PayMode | null>(null);
  // «دفع» from «بانتظار الدفع اليوم» opens the dialog once the context says the drawer is open;
  // without one the drawer shows «افتح صندوقك أولًا» instead (review N1).
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || !payFirst || ctx === undefined) return;
    asked.current = true;
    if (payable && canPay) setPaying('pay');
  }, [payFirst, ctx, payable, canPay]);
  const timeZone = ctx?.timeZone ?? 'Asia/Damascus';

  const description = [
    inv.patient.displayName,
    text('invFile', { number: inv.patient.fileNumber }),
    inv.doctor.name ?? '',
  ]
    .filter((s) => s !== '')
    .join(' · ');

  return (
    <Frame
      title={
        <span className="flex items-center gap-2">
          {titleOf(text, inv)}
          <Badge tone={STATE_TONE[inv.state]}>{text(INVOICE_STATE[inv.state])}</Badge>
        </span>
      }
      description={description}
      onClose={onClose}
    >
      {editor.problem !== null && (
        <ProblemNote problem={editor.problem} onDone={editor.clearProblem} />
      )}
      {access.support && <Callout tone="info">{text('invSupportReadOnly')}</Callout>}
      <InvoiceNotices inv={inv} />
      {inv.voided !== null && <VoidBox inv={inv} timeZone={timeZone} onReplacement={onOpen} />}
      {ctx !== undefined && (
        <>
          <InvoiceLines
            inv={inv}
            base={ctx.base}
            editor={editor}
            editable={editable}
            // The line's own doctor is refused by the server (`own_line`), drawn as a problem.
            labCostAllowed={() => access.charge && !draft && inv.state !== 'voided'}
            services={services}
            frequent={frequent}
            doctorName={inv.doctor.name}
          />
          <CurrencyAndDiscount
            inv={inv}
            enabled={ctx.enabled}
            editor={editor}
            editable={editable}
            aboveLimit={access.aboveLimit}
            limitPct={ctx.discountLimitPct}
          />
        </>
      )}
      <InvoiceTotals inv={inv} timeZone={timeZone} />
      <InvoicePayments inv={inv} timeZone={timeZone} />
      <InvoiceFooter
        inv={inv}
        charge={access.charge}
        canPay={canPay}
        blocked={blocksIssue(editor.problem)}
        busy={editor.busy !== null}
        onClose={onClose}
        onIssue={(pay) => {
          void editor.issue().then((issued) => {
            if (issued !== null && pay) setPaying('pay');
          });
        }}
        onPay={setPaying}
      />
      {paying !== null && ctx !== undefined && (
        <PayDialog
          tenantId={tenantId}
          session={session}
          inv={inv}
          ctx={ctx}
          mode={paying}
          onClose={() => {
            setPaying(null);
          }}
        />
      )}
    </Frame>
  );
}

const PROBLEM_WORDS = {
  stale: ['invStaleTitle', 'invStaleText'],
  aboveLimit: [null, 'invDiscountAboveLimit'],
  reasonRequired: [null, 'invDiscountReasonNeeded'],
  empty: [null, 'invEmpty'],
  notDraft: ['invNotDraftTitle', 'invNotDraftText'],
  currencyLocked: [null, 'invCurrencyLockedText'],
  noRate: ['invNoRateTitle', 'invNoRateText'],
  ownLine: [null, 'invOwnLine'],
  device: ['invDeviceTitle', 'invDeviceText'],
  offline: ['invOfflineTitle', 'invOfflineText'],
  failed: [null, 'invFailed'],
} as const;

function ProblemNote({ problem, onDone }: { problem: Problem; onDone: () => void }) {
  const text = useBillingText();
  // The discount field says these itself (gap 10).
  if (problem.kind === 'aboveLimit' || problem.kind === 'reasonRequired') return null;
  const [title, body] = PROBLEM_WORDS[problem.kind];
  const stale = problem.kind === 'stale';
  return (
    <Callout
      tone={stale || problem.kind === 'noRate' ? 'warning' : 'danger'}
      {...(problem.kind === 'offline' ? { icon: 'wifi-slash' as const } : {})}
      data-kind={problem.kind}
      title={title === null ? undefined : text(title)}
      action={
        stale ? (
          <Button size="sm" variant="secondary" onClick={onDone}>
            {text('invShowCurrent')}
          </Button>
        ) : undefined
      }
    >
      {text(body, stale ? { by: problem.by ?? 'none' } : {})}
    </Callout>
  );
}
