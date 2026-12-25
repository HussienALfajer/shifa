// «التذكير بالأقساط» in the plan (slice A-09-06; drawing `A09Plan`, approved 2026-12-24; spec A-09
// criterion 47): one message the day before each installment, with its date and never its amount.
// «لا تذكّر» stops this plan's; the clinic's own switch stops everyone's and is changed elsewhere.
import { Callout, Switch } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { fullDate } from '../../appointments/time.ts';
import { useCommand } from '../../messaging/data.ts';
import { refusalText } from '../../messaging/parts.tsx';
import { type MessagingText, useMessagingText } from '../../messaging/text.ts';
import { useShell } from '../../providers.tsx';
import { settleInvoices } from '../account-data.ts';
import { dayIn } from '../format.ts';
import { type Invoice, invoiceKey } from '../invoice-data.ts';

type Plan = NonNullable<Invoice['plan']>;
type Installment = Plan['installments'][number];

/** «يُذكَّر في 01/01/2027», «ذُكّر في 01/12/2026»; nothing of a paid one that was never told. */
export function reminderNote(text: MessagingText, i: Installment, timeZone: string): string {
  const { reminder } = i;
  if (reminder === null) return i.state === 'upcoming' ? text('planRemindNone') : '';
  const { state, dueOn, at } = reminder;
  if (state === 'waiting') return text('planRemindDue', { date: fullDate(dueOn) });
  if (state === 'manual') return text('planRemindByHand');
  if (state === 'maybe') return text('planRemindMaybe');
  if (state === 'failed' || state === 'dropped') return text('planRemindNone');
  return text('planRemindTold', { date: fullDate(at === null ? dueOn : dayIn(at, timeZone)) });
}

export function PlanRemindersBox({
  tenantId,
  inv,
  plan,
  mayChange,
}: {
  tenantId: string;
  inv: Invoice;
  plan: Plan;
  mayChange: boolean;
}) {
  const text = useMessagingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const online = useOnline();
  const { busy, send } = useCommand();
  const [refused, setRefused] = useState<string | null>(null);
  const title = useId();
  const { on, clinicOn } = plan.reminders;
  const goes = on && clinicOn;

  const change = async (next: boolean) => {
    const outcome = await send(
      (commandId) =>
        shell.api.PUT('/billing/invoices/{id}/plan/reminders', {
          params: { path: { id: inv.id } },
          body: { commandId, on: next, expectVersion: plan.version },
        }),
      String(next),
    );
    if (outcome.kind === 'ok') {
      setRefused(null);
      settleInvoices(queryClient, tenantId, [outcome.data]);
      return;
    }
    if (outcome.code === 'busy') return;
    setRefused(outcome.code);
    if (outcome.code !== 'network') {
      void queryClient.invalidateQueries({ queryKey: invoiceKey(tenantId, inv.id) });
    }
  };

  return (
    <section
      aria-labelledby={title}
      data-testid="plan-reminders"
      className="flex flex-col gap-2 rounded-control border border-border-strong p-4"
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
          <h3 id={title} className="m-0 text-data leading-body font-semibold">
            {text('planRemindTitle')}
          </h3>
          <p className="m-0 text-caption leading-body text-text-muted">{text('planRemindText')}</p>
        </div>
        <Switch
          checked={goes}
          disabled={!mayChange || !clinicOn || !online || busy}
          onCheckedChange={(next) => void change(next)}
        >
          {text(goes ? 'planRemindOn' : 'planRemindOff')}
        </Switch>
      </div>
      {!clinicOn ? (
        <p className="m-0 text-data leading-body">{text('planRemindClinicOff')}</p>
      ) : (
        !on && <p className="m-0 text-data leading-body">{text('planRemindOffText')}</p>
      )}
      {!mayChange && (
        <p className="m-0 text-caption leading-body text-text-muted">{text('planRemindView')}</p>
      )}
      {refused !== null && (
        <Callout tone="danger" title={text('actionFailedTitle')}>
          {refusalText(text, refused)}
        </Callout>
      )}
    </section>
  );
}
