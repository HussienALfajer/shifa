// The invoice drawer (slice A-06-11a; drawing `A06Invoice`; screen contract row «الفاتورة»): the
// wide Drawer over the appointment, the chart or «بانتظار الدفع اليوم». Opened for a patient it
// opens the draft first (`opening.tsx`); opened for an invoice it reads it. Every edit saves at once; a change on another device is
// drawn at once with who made it (improvement 7). Paying opens the payment dialog over it.
import { Badge, Button, Callout } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import type { SessionView } from '../../session.ts';
import { accountAccess } from '../account-data.ts';
import { useBillingContext } from '../data.ts';
import { useDeviceBilling } from '../device.ts';
import {
  type Invoice,
  InvoiceReadError,
  invoiceAccess,
  useBranchServices,
  useFrequent,
  useInvoice,
  useInvoiceSignal,
} from '../invoice-data.ts';
import { draftFor, draftTarget, ratesTime } from '../offline/invoice.ts';
import { useDeviceEditor } from '../offline/use-device-editor.ts';
import { PayDialog } from '../pay/dialog.tsx';
import { PlanDialog } from '../plan/plan-dialog.tsx';
import { useBillingPrint } from '../print/use-print.tsx';
import { RefundDialog } from '../refund/refund-dialog.tsx';
import { INVOICE_STATE, useBillingText } from '../text.ts';
import { VoidDialog } from '../void/void-dialog.tsx';
import { blocksIssue, CurrencyAndDiscount } from './discount.tsx';
import { InvoiceFooter, type MoreAction, type PayMode } from './footer.tsx';
import { InvoiceLines } from './lines.tsx';
import { Frame, type InvoiceTarget, Loading, Opening } from './opening.tsx';
import { InvoiceNotices, InvoicePayments, InvoiceTotals, VoidBox } from './totals.tsx';
import { type InvoiceEditor, type Problem, useInvoiceEditor } from './use-editor.ts';
import { STATE_TONE, titleOf } from './view.ts';

export type { InvoiceTarget } from './opening.tsx';

export interface InvoiceDrawerProps {
  tenantId: string;
  session: SessionView;
  target: InvoiceTarget;
  onClose: () => void;
}

export function InvoiceDrawer({ tenantId, session, target, onClose }: InvoiceDrawerProps) {
  const device = useDeviceBilling();
  const [id, setId] = useState<string | null>(target.kind === 'read' ? target.invoiceId : null);
  const [payFirst, setPayFirst] = useState(target.kind === 'read' && target.pay === true);
  // Chosen once: a draft begun on the device stays the device's when the connection returns.
  const [onDevice] = useState(device.active);
  if (id === null && target.kind === 'open') {
    // Offline on the reception device the draft is the drawer's own until issued (A-06-13).
    if (onDevice) {
      return (
        <DeviceDraft
          tenantId={tenantId}
          session={session}
          target={target}
          onIssued={(inv, pay) => {
            setPayFirst(pay);
            setId(inv.id);
          }}
          onClose={onClose}
        />
      );
    }
    return <Opening tenantId={tenantId} target={target} onOpened={setId} onClose={onClose} />;
  }
  return (
    <Loaded
      key={id}
      tenantId={tenantId}
      session={session}
      id={id ?? ''}
      payFirst={payFirst}
      onOpen={setId}
      onClose={onClose}
    />
  );
}

/** A draft opened on the device offline: priced from the store, issued into the outbox. */
function DeviceDraft({
  tenantId,
  session,
  target,
  onIssued,
  onClose,
}: {
  tenantId: string;
  session: SessionView;
  target: Extract<InvoiceTarget, { kind: 'open' }>;
  onIssued: (inv: Invoice, pay: boolean) => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const device = useDeviceBilling();
  const [initial] = useState(() => {
    const day = device.offline.local;
    const local = device.local;
    const who = day === null ? null : draftTarget(target, day);
    return who === null || local === null ? null : draftFor(who, local);
  });
  const editor = useDeviceEditor(initial, { aboveLimit: invoiceAccess(session).aboveLimit });
  if (editor.draft === null) {
    return (
      <Frame title={text('invNew')} onClose={onClose}>
        <Callout tone="danger" data-kind="readFailed">
          {text('invReadFailed')}
        </Callout>
      </Frame>
    );
  }
  return (
    <InvoiceBody
      tenantId={tenantId}
      session={session}
      inv={editor.draft}
      payFirst={false}
      deviceEditor={editor}
      onIssued={onIssued}
      onOpen={() => undefined}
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
  deviceEditor,
  onIssued,
  onOpen,
  onClose,
}: {
  tenantId: string;
  session: SessionView;
  inv: Invoice;
  payFirst: boolean;
  /** A draft on the device offline: its own editor, and where the issued invoice goes. */
  deviceEditor?: InvoiceEditor;
  onIssued?: (inv: Invoice, pay: boolean) => void;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const access = invoiceAccess(session);
  const device = useDeviceBilling();
  const ctx = useBillingContext(tenantId, inv.branchId).data;
  const serverEditor = useInvoiceEditor(tenantId, inv);
  const editor = deviceEditor ?? serverEditor;
  const provisional = inv.number === null && inv.provisionalNumber !== null;
  const draft = inv.state === 'draft';
  const editable = draft && access.charge;
  const services = useBranchServices(tenantId, inv.branchId, editable).data ?? [];
  const frequent = useFrequent(tenantId, inv.branchId, inv.doctor.memberId, editable).data ?? [];
  const canPay = ctx?.session?.state === 'open';
  const payable = inv.state === 'issued' || inv.state === 'partly_paid';
  const [paying, setPaying] = useState<PayMode | null>(null);
  const [acting, setActing] = useState<MoreAction | null>(null);
  // Offline only a refund works from «المزيد»; the void is shown disabled, «الإلغاء يحتاج اتصالًا»
  // (`A06Invoice` offline), a plan and the A5 print are left out.
  const more = moreActions(inv, accountAccess(session)).filter(
    (a) => !device.active || a === 'refund' || a === 'void',
  );
  const prints = useBillingPrint();
  const [printFailed, setPrintFailed] = useState(false);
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
          {provisional && <Badge tone="warning">{text('invProvisionalBadge')}</Badge>}
        </span>
      }
      description={description}
      onClose={onClose}
    >
      {editor.problem !== null && (
        <ProblemNote problem={editor.problem} onDone={editor.clearProblem} />
      )}
      {access.support && <Callout tone="info">{text('invSupportReadOnly')}</Callout>}
      {provisional && (
        <Callout tone="warning" data-kind="provisional" title={text('invProvisionalTitle')}>
          {text('invProvisionalText', {
            number: inv.provisionalNumber,
            time: ratesTime(device.local, timeZone),
          })}
        </Callout>
      )}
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
      {printFailed && (
        <Callout tone="danger" data-kind="print-failed">
          {text('printFailed')}
        </Callout>
      )}
      <InvoiceFooter
        inv={inv}
        charge={access.charge}
        canPay={canPay}
        blocked={blocksIssue(editor.problem)}
        busy={editor.busy !== null}
        onClose={onClose}
        onIssue={(pay) => {
          void editor.issue().then((issued) => {
            if (issued === null) return;
            if (onIssued) onIssued(issued, pay);
            else if (pay) setPaying('pay');
          });
        }}
        onPay={setPaying}
        more={more}
        offline={device.active}
        onMore={(action) => {
          if (action !== 'print') {
            setActing(action);
            return;
          }
          setPrintFailed(false);
          void prints.invoice(inv.id, inv.plan !== null).then((ok) => {
            setPrintFailed(!ok);
          });
        }}
      />
      {acting === 'plan' && (
        <PlanDialog
          tenantId={tenantId}
          inv={inv}
          timeZone={timeZone}
          canPay={canPay}
          onPay={() => {
            setActing(null);
            setPaying('pay');
          }}
          onClose={() => {
            setActing(null);
          }}
        />
      )}
      {acting === 'refund' && (
        <RefundDialog
          tenantId={tenantId}
          inv={inv}
          allowed={accountAccess(session).refund}
          onClose={() => {
            setActing(null);
          }}
        />
      )}
      {acting === 'void' && (
        <VoidDialog
          tenantId={tenantId}
          inv={inv}
          allowed={accountAccess(session).void}
          refundAllowed={accountAccess(session).refund}
          canCharge={access.charge}
          onVoided={(replacement) => {
            setActing(null);
            if (replacement !== null) onOpen(replacement);
          }}
          onClose={() => {
            setActing(null);
          }}
        />
      )}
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

/**
 * «المزيد» on an issued invoice (A-06-11b): a plan while something is owed, a refund once something
 * was paid, a void while it stands. Refund and void are offered to whoever charges; the dialog says
 * who may when the member may not (`refundNoPerm`, `voidNoPerm`). Its A5 print, with the plan
 * when it has one (A-06-12; improvement 13), for whoever reads it.
 */
function moreActions(inv: Invoice, access: ReturnType<typeof accountAccess>): MoreAction[] {
  if (inv.state === 'draft' || inv.state === 'voided') return [];
  const out: MoreAction[] = [];
  const owed = inv.state === 'issued' || inv.state === 'partly_paid';
  if (owed && access.charge) out.push('plan');
  if (inv.totals.paid.minor !== '0' && (access.charge || access.refund)) out.push('refund');
  if (access.charge || access.void) out.push('void');
  out.push('print');
  return out;
}

const PROBLEM_WORDS = {
  stale: ['invStaleTitle', 'invStaleText'],
  aboveLimit: [null, 'invDiscountAboveLimit'],
  reasonRequired: [null, 'invDiscountReasonNeeded'],
  discountTooLarge: [null, 'invDiscountTooLarge'],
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
