// «اتفاق تقسيط» (slice B-02-08; spec B-02b criteria 12–15; design/screens/dental-plans/agree*): accepted
// treatments charged today, one invoice for each currency, and the days they are paid on.
import { Button, Callout, Checkbox, DatePicker } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { todayIn } from '../../appointments/time.ts';
import { settleInvoices } from '../../billing/account-data.ts';
import { useBillingContext } from '../../billing/data.ts';
import type { Invoice } from '../../billing/invoice-data.ts';
import { cashUnits } from '../../billing/pay/amounts.ts';
import { useWrite } from '../../patient-app/use-write.ts';
import { useShell } from '../../providers.tsx';
import { Line } from '../plans/ask.tsx';
import type { Currency } from '../plans/draft.ts';
import { sumsOf } from '../plans/place.ts';
import { type Said, SaidCallout } from '../plans/said.tsx';
import { listed } from '../teeth/text.ts';
import { agreeable, bodyOf, partOf, type Typed, UNTYPED } from './agreement.ts';
import { AgreementDone } from './agreement-done.tsx';
import { Schedule } from './agreement-form.tsx';
import { Box, Halves, PageOf } from './box.tsx';
import type { MoneyPage } from './plan-money.tsx';
import { chargingRefused } from './refused.ts';

export function AgreementPage({ of, onBack }: { of: MoneyPage; onBack: () => void }) {
  const { plan, words, text, tenantId, zone, online, onChanged } = of;
  const { money, at } = words;
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const writing = useWrite();
  const today = todayIn(zone);
  const context = useBillingContext(tenantId, plan.branchId).data;
  const items = agreeable(plan.items);
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [from, setFrom] = useState<string | null>(today);
  const [typed, setTyped] = useState<Partial<Record<Currency, Typed>>>({});
  const [said, setSaid] = useState<Said | null>(null);
  const [agreed, setAgreed] = useState<readonly Invoice[] | null>(null);
  const chosen = items.filter((i) => !off.has(i.id));
  const isBusy = writing.busy !== null;

  const units = context === undefined ? null : cashUnits(context);
  const parts = sumsOf(chosen).map(({ currency, net }) =>
    partOf(currency, net, typed[currency] ?? UNTYPED, {
      from: from ?? today,
      // Dollars and liras in whole notes; whole until the branch's own are known.
      unit: units?.[currency] ?? 100n,
    }),
  );
  const nameOf = (id: string) => {
    const item = plan.items.find((i) => i.id === id);
    return item ? `${item.name} ${at(item)}` : [];
  };

  const issue = async () => {
    setSaid(null);
    const itemIds = chosen.map((i) => i.id);
    const perCurrency = bodyOf(parts);
    const result = await writing.send(
      'agree',
      [plan.id, plan.version, itemIds, perCurrency],
      (commandId) =>
        shell.api.POST('/billing/plans/{id}/agreement', {
          params: { path: { id: plan.id } },
          body: { commandId, expectVersion: plan.version, itemIds, perCurrency },
        }),
    );
    if (result.kind === 'ok') {
      const { invoices } = result.value;
      settleInvoices(queryClient, tenantId, invoices);
      setAgreed(invoices);
      await onChanged();
      return;
    }
    setSaid(chargingRefused(text, words, result, (ids) => listed(ids.flatMap(nameOf))));
    // The plan is not what was on the page any more: it is read before the next press.
    if (result.kind === 'refused' && result.status === 409) await onChanged();
  };

  if (agreed !== null)
    return <AgreementDone {...{ agreed, tenantId, text, money, onChanged, onBack }} />;
  return (
    <PageOf
      data-testid="agreement"
      title={text('agree')}
      about={text('agreeAbout')}
      back={text('backToPlan')}
      onBack={onBack}
      busy={isBusy}
    >
      <Halves
        sideFirst
        main={
          <>
            {parts.map((part) => (
              <Schedule
                key={part.currency}
                {...{ part, text, money, today }}
                typed={typed[part.currency] ?? UNTYPED}
                onType={(next) => {
                  setSaid(null);
                  setTyped({ ...typed, [part.currency]: next });
                }}
              />
            ))}
            {parts.length === 0 && (
              <Callout>{text(items.length === 0 ? 'noneToAgree' : 'chooseOne')}</Callout>
            )}
            <Box title={text('issueTitle')}>
              {said !== null && (
                <div role="status">
                  <SaidCallout said={said} />
                </div>
              )}
              <Button
                variant="primary"
                size="lg"
                className="self-start max-md:self-stretch"
                loading={isBusy}
                disabled={
                  !online ||
                  of.isReading ||
                  from === null ||
                  parts.length === 0 ||
                  parts.some((p) => p.problem !== null)
                }
                onClick={() => void issue()}
              >
                {text('issueInvoices', { count: Math.max(parts.length, 1) })}
              </Button>
              <Line icon="info">{text('issueRevenue')}</Line>
              <Line icon="info">{text('issueStays')}</Line>
            </Box>
          </>
        }
        side={
          <Box title={text('acceptedTitle')}>
            {items.map((item) => (
              <Checkbox
                key={item.id}
                checked={!off.has(item.id)}
                disabled={isBusy}
                description={item.net && money(item.net)}
                onCheckedChange={(on) => {
                  const next = new Set(off);
                  if (on) next.delete(item.id);
                  else next.add(item.id);
                  setSaid(null);
                  setOff(next);
                  // Another sum: what was typed made the one before it.
                  const currency = item.net?.currency;
                  if (currency !== undefined) setTyped({ ...typed, [currency]: UNTYPED });
                }}
              >
                {`${item.name}، ${at(item)}`}
              </Checkbox>
            ))}
            <DatePicker
              label={text('agreeDay')}
              hint={text('agreeDayHint')}
              min={today}
              value={from}
              onValueChange={(day) => {
                setFrom(day);
                // The dates follow it; what was typed for one stays with its amount.
                setTyped(
                  Object.fromEntries(
                    Object.entries(typed).map(([c, t]) => [c, { ...t, dates: {} }]),
                  ),
                );
              }}
            />
          </Box>
        }
      />
    </PageOf>
  );
}
