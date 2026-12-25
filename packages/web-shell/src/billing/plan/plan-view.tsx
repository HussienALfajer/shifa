// A plan read only (slice A-06-11b; drawing `A06Plan` state `planView`; criterion 43): the invoice,
// what was paid and what is left with today's equivalents, the down payment and each installment
// with its date, state and days late (the receipt that paid the down payment), an overdue
// installment called out (no fine, paid at today's rate), and the actions: «تعديل الخطة» for
// `billing.charge`, «دفع القسط المتأخر» or «دفع القسط» with an open drawer.
import { Badge, type BadgeTone, Button, Callout, DialogActions } from '@shifa/ui';
import { joined } from '../../appointments/text.ts';
import { useMessagingText } from '../../messaging/text.ts';
import { amountText, equivalentsText } from '../invoice/view.ts';
import type { Invoice } from '../invoice-data.ts';
import { useBillingText } from '../text.ts';
import { PlanRemindersBox, reminderNote } from './plan-reminders.tsx';

const STATE = {
  paid: ['planStatePaid', 'success'],
  due: ['planStateDue', 'info'],
  overdue: ['planStateOverdue', 'warning'],
  upcoming: ['planStateUpcoming', 'neutral'],
} as const satisfies Record<string, readonly [string, BadgeTone]>;

/** `2026-12-23` → `23/12/2026`. */
const dayText = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;

export function PlanView({
  tenantId,
  inv,
  timeZone,
  canPay,
  charge = true,
  onEdit,
  onPay,
  onClose,
}: {
  tenantId: string;
  inv: Invoice;
  timeZone: string;
  canPay: boolean;
  charge?: boolean;
  onEdit: () => void;
  onPay: () => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const messaging = useMessagingText();
  const plan = inv.plan;
  if (plan === null) return null;
  const late = plan.installments.findIndex((i) => i.state === 'overdue');
  const lateRow = plan.installments[late];
  const owed = plan.installments.some((i) => i.state !== 'paid');
  const receipt = inv.payments.find((p) => p.receiptId === plan.downPayment.paidReceiptId);
  const eq = equivalentsText(text, inv, timeZone);
  return (
    <>
      {lateRow !== undefined && (
        <Callout
          tone="warning"
          title={text('planLateTitle', { n: late + 1, count: lateRow.overdueDays })}
        >
          {text('planLateText', { date: dayText(lateRow.dueDate) })}
        </Callout>
      )}
      <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-1 rounded-control bg-bg-surface-raised px-4 py-3 text-data">
        <dt className="font-semibold">{text('planInvoiceTotal')}</dt>
        <dd className="m-0 font-semibold tabular-nums">
          <bdi>{amountText(text, inv.totals.total)}</bdi>
        </dd>
        <dt className="text-text-muted">{text('invPaid')}</dt>
        <dd className="m-0 tabular-nums">
          <bdi>{amountText(text, inv.totals.paid)}</bdi>
        </dd>
        <dt className="text-text-muted">{text('invBalance')}</dt>
        <dd className="m-0 tabular-nums">
          <bdi>{amountText(text, inv.totals.balance)}</bdi>
          {eq === null ? null : <span className="block text-caption text-text-muted">{eq}</span>}
        </dd>
      </dl>
      <ul aria-label={text('planRows')} className="m-0 flex list-none flex-col gap-1 p-0">
        <Row
          name={text('planDown')}
          date=""
          note={receipt === undefined ? '' : text('planPaidBy', { number: receipt.number ?? '' })}
          state={plan.downPayment.paidReceiptId === null ? null : 'paid'}
          paidWord={text('planPaidBadge')}
          amount={amountText(text, plan.downPayment.amount)}
        />
        {plan.installments.map((i, n) => (
          <Row
            key={i.id}
            name={text('planInstallmentN', { n: n + 1 })}
            date={dayText(i.dueDate)}
            note={joined(
              i.state === 'overdue' ? text('planLateDays', { count: i.overdueDays }) : '',
              reminderNote(messaging, i, timeZone),
            )}
            state={i.state}
            amount={amountText(text, i.amount)}
          />
        ))}
      </ul>
      <PlanRemindersBox tenantId={tenantId} inv={inv} plan={plan} mayChange={charge} />
      <DialogActions>
        {charge && (
          <Button variant="ghost" onClick={onEdit}>
            {text('planEdit')}
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          {text('invClose')}
        </Button>
        {charge && owed && (
          <Button variant="primary" disabled={!canPay} onClick={onPay}>
            {text(lateRow === undefined ? 'planPayNext' : 'planPayLate')}
          </Button>
        )}
      </DialogActions>
    </>
  );
}

function Row({
  name,
  date,
  note,
  state,
  paidWord,
  amount,
}: {
  name: string;
  date: string;
  note: string;
  state: keyof typeof STATE | null;
  paidWord?: string;
  amount: string;
}) {
  const text = useBillingText();
  return (
    <li
      data-slot="plan-view-row"
      data-state={state ?? 'none'}
      className="flex items-center gap-3 border-b border-border-default py-2 text-data"
    >
      <span className="flex flex-1 flex-col">
        <strong>{date === '' ? name : `${name} · ${date}`}</strong>
        {note !== '' && <span className="text-caption text-text-muted">{note}</span>}
      </span>
      {state !== null && <Badge tone={STATE[state][1]}>{paidWord ?? text(STATE[state][0])}</Badge>}
      <b className="tabular-nums">
        <bdi>{amount}</bdi>
      </b>
    </li>
  );
}
