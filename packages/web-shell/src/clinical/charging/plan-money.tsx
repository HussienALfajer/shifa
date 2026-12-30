// The money of a plan beside its treatments (slice B-02-08; design/screens/dental-plans/account, agree,
// stop): «العلاجات» and «الحساب», and in their place, while they are asked, the agreement and the stop of
// what is charged. The dentist's plan and reception's alike.
import { Tab, TabList, TabPanel, Tabs } from '@shifa/ui';
import { type ReactNode, useRef, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { accountAccess } from '../../billing/account-data.ts';
import { InvoiceDrawer } from '../../billing/invoice/drawer.tsx';
import { type DeskPlan, type Plan, waitsCharged } from '../plans/draft.ts';
import type { PlanWords } from '../plans/place.ts';
import { Account } from './account.tsx';
import { AgreementPage } from './agreement-page.tsx';
import { firstOwing, usePlanAccount } from './plan-account.ts';
import { StopDenied, StopPage } from './stop-page.tsx';
import { type ChargingText, useChargingText } from './words.ts';

/** What the pages of a plan's money stand on. */
export interface MoneyPage {
  readonly plan: Plan | DeskPlan;
  readonly words: PlanWords;
  readonly text: ChargingText;
  readonly tenantId: string;
  readonly zone: string;
  readonly online: boolean;
  /** The plan is being read again. */
  readonly isReading: boolean;
  /** Something was written, or another device wrote: the plan is read again. */
  readonly onChanged: () => Promise<void>;
}

export interface MoneyActs {
  /** Null: not of this member, or nothing of the plan can be agreed on now. */
  readonly agree: (() => void) | null;
  /** A stop that reduces an invoice, or says who may; null: none is needed. */
  readonly stop: (() => void) | null;
  /** «ألغِ ما لم يُحسب» was pressed: the question of the rest is open. */
  readonly asksRest: boolean;
}

/** What is to be done with the money of it, as the server allows this member. */
export function moneyOf({ allowed, items, totals }: Plan | DeskPlan) {
  const waits = items.some(waitsCharged);
  return {
    agree: allowed.includes('agree') && totals !== undefined,
    /** `denied`: they stop only what is on no invoice. */
    stop: !waits
      ? null
      : allowed.includes('reduce') && totals !== undefined
        ? ('reduce' as const)
        : allowed.includes('stop')
          ? ('denied' as const)
          : null,
  };
}

type Front = 'work' | 'money' | 'agree' | 'stop';

export function PlanMoney({
  plan,
  words,
  sex,
  tenantId,
  zone,
  online,
  isReading,
  disabled,
  isOff,
  hasAccount,
  reread,
  onMoney,
  children,
}: {
  plan: Plan | DeskPlan;
  words: PlanWords;
  sex: 'male' | 'female';
  tenantId: string;
  zone: string;
  online: boolean;
  isReading: boolean;
  /** Another write is on its way, or another device changed the plan. */
  disabled: boolean;
  /** The clinic has the dental pack no more: nothing new is agreed. */
  isOff: boolean;
  /** It was offered: a draft that never was has no account. */
  hasAccount: boolean;
  /** Whether it was read. */
  reread: () => Promise<boolean>;
  /** An agreement or a stop stands in its place: the plan in front stays. */
  onMoney: (is: boolean) => void;
  children: (acts: MoneyActs) => ReactNode;
}) {
  const text = useChargingText(sex);
  const session = useSignedIn();
  const [front, setFront] = useState<Front>('work');
  /** Where «عد إلى الخطة» leads. */
  const [from, setFrom] = useState<'work' | 'money'>('work');
  const [asksRest, setAsksRest] = useState(false);
  const [opened, setOpened] = useState<{ id: string; pay: boolean } | null>(null);
  const behind = useRef(false);
  const isPriced = hasAccount && plan.totals !== undefined;
  // The right to see the prices went: what stood on them goes with it.
  const at = front === 'money' && !isPriced ? 'work' : front;
  const account = usePlanAccount(tenantId, plan, at === 'money');

  const onChanged = async () => {
    behind.current = !(await reread());
  };
  const show = (next: Front) => {
    setAsksRest(false);
    if (next === 'work' || next === 'money') setFrom(next);
    setFront(next);
    onMoney(next === 'agree' || next === 'stop');
  };
  const back = () => {
    show(from);
    if (behind.current) void onChanged();
  };
  const may = moneyOf(plan);
  const canAgree = may.agree && !isOff;
  const act = (next: Front) => () => {
    show(next);
  };
  const of: MoneyPage = { plan, words, text, tenantId, zone, online, isReading, onChanged };
  if (at === 'agree') return <AgreementPage of={of} onBack={back} />;
  if (at === 'stop')
    return may.stop === 'denied' ? (
      <StopDenied
        of={of}
        onBack={back}
        onRest={
          plan.items.some(
            (i) => !i.charged && ['draft', 'offered', 'accepted', 'expired'].includes(i.state),
          )
            ? () => {
                show('work');
                setAsksRest(true);
              }
            : null
        }
      />
    ) : (
      <StopPage of={of} onBack={back} />
    );

  const work = children({
    agree: canAgree ? act('agree') : null,
    stop: may.stop === null ? null : act('stop'),
    asksRest,
  });
  if (!isPriced) return work;
  const owing = account.data === undefined ? null : firstOwing(account.data.invoices);
  return (
    <>
      <Tabs
        value={at}
        onValueChange={(next) => {
          show(next === 'money' ? 'money' : 'work');
        }}
      >
        <TabList aria-label={text('moneyTabs')}>
          <Tab value="work">{text('tabWork')}</Tab>
          <Tab value="money">{text('tabMoney')}</Tab>
        </TabList>
        <TabPanel value={at} className="flex min-w-0 flex-col gap-4 pt-4">
          {at === 'work' ? (
            work
          ) : (
            <Account
              read={account}
              items={plan.items}
              words={{ text, money: words.money }}
              zone={zone}
              online={online && !disabled}
              acts={{
                agree: canAgree ? act('agree') : null,
                pay:
                  owing === null || !accountAccess(session).charge
                    ? null
                    : () => {
                        setOpened({ id: owing.id, pay: true });
                      },
                stop: may.stop === null ? null : act('stop'),
              }}
              onOpen={(id) => {
                setOpened({ id, pay: false });
              }}
            />
          )}
        </TabPanel>
      </Tabs>
      {opened !== null && session !== undefined && (
        <InvoiceDrawer
          tenantId={tenantId}
          session={session}
          target={{ kind: 'read', invoiceId: opened.id, pay: opened.pay }}
          onClose={() => {
            setOpened(null);
            // What was paid, reduced or voided there changes what may be done with the plan.
            void onChanged();
          }}
        />
      )}
    </>
  );
}
