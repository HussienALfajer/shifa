// What the plan asks before it changes: one question at a time.
import { AnswerDialog } from './answer.tsx';
import { AddDialog, MakeDialog } from './make.tsx';
import { type Item, numbered, type Plan, spread, stateOf } from './model.ts';
import { PaperDialog } from './paper.tsx';
import { DiscountDialog, OfferDialog } from './plan-dialogs.tsx';
import { SendPlan } from './plan-send.tsx';
import { StopLight } from './stop.tsx';

export type Shows = 'make' | 'add' | 'off' | 'offer' | 'answer' | 'paper' | 'send' | 'stop';
/** What an expired offer costs at today's list. */
const today = (items: readonly Item[]) =>
  items.map((i) => (i.state === 'expired' && i.id === 'implant' ? { ...i, price: 480 } : i));

export function offered(plan: Plan, until: string): Plan {
  const { extra, sent, ...rest } = plan;
  const items = spread(today(plan.items), extra ?? {}).map((i) =>
    i.state === 'draft' || i.state === 'expired' ? { ...i, state: 'offered' as const } : i,
  );
  return {
    ...rest,
    items,
    state: stateOf(items, plan.state),
    number: numbered('2026-000331'),
    until,
    ...(sent ? { sent: 'newer' as const } : {}),
  };
}
export function answered(plan: Plan, yes: readonly string[], refuse: boolean): Plan {
  const groups = new Set(plan.items.filter((i) => yes.includes(i.id)).map((i) => i.choice));
  const items = plan.items.map((i) => {
    if (i.state !== 'offered') return i;
    if (yes.includes(i.id)) return { ...i, state: 'accepted' as const };
    if (refuse || (i.choice && groups.has(i.choice))) return { ...i, state: 'declined' as const };
    return i;
  });
  return {
    ...plan,
    items,
    state: stateOf(items, plan.state),
    answered: 'سجّلت أنت رد المريض، الآن',
  };
}

export function PlanAsks({
  show,
  on,
  plan,
  minor,
  account,
  limited,
  outside,
  onPlan,
  onOffered,
  onClose,
}: {
  show: Shows | undefined;
  /** The treatment the question is about. */
  on: Item | undefined;
  plan: Plan | undefined;
  minor: boolean;
  account: boolean;
  limited: boolean;
  outside: boolean;
  onPlan: (p: Plan) => void;
  onOffered: () => void;
  onClose: () => void;
}) {
  if (show === 'make')
    return (
      <MakeDialog
        held={plan !== undefined && !['declined', 'expired', 'stopped'].includes(plan.state)}
        onClose={onClose}
        onMake={(items, name) => {
          onPlan({ state: 'draft', items, name });
          onClose();
        }}
      />
    );
  if (!plan) return null;
  const { items } = plan;
  switch (show) {
    case 'add':
      return (
        <AddDialog
          instead={on}
          outside={outside}
          onClose={onClose}
          onAdd={(i) => {
            if (on) {
              const choice = on.choice ?? `of-${on.id}`;
              const at = items.findIndex((o) => o.id === on.id);
              const next = items.map((o) =>
                o.id === on.id ? { ...o, choice, recommended: o.recommended ?? !o.choice } : o,
              );
              next.splice(at + 1, 0, { ...i, choice });
              onPlan({ ...plan, items: next });
            } else onPlan({ ...plan, items: [...items, i] });
            onClose();
          }}
        />
      );
    case 'off':
      return (
        <DiscountDialog
          item={on}
          items={items}
          allowed={!limited}
          onClose={onClose}
          onSave={(amount, cur, percent) => {
            if (on) {
              onPlan({
                ...plan,
                items: items.map((i) => {
                  if (i.id !== on.id) return i;
                  const bare = { ...i };
                  delete bare.off;
                  delete bare.less;
                  return percent === undefined
                    ? { ...bare, less: amount }
                    : { ...bare, off: percent };
                }),
              });
            } else onPlan({ ...plan, extra: { ...plan.extra, [cur]: amount } });
            onClose();
          }}
        />
      );
    case 'offer':
      return (
        <OfferDialog
          items={today(items)}
          extra={plan.extra}
          again={plan.state === 'expired'}
          onClose={onClose}
          onOffer={(until) => {
            onPlan(offered(plan, until));
            onOffered();
            onClose();
          }}
        />
      );
    case 'answer':
      return (
        <AnswerDialog
          items={items}
          minor={minor}
          until={plan.until ?? ''}
          onClose={onClose}
          onSave={(yes, refuse) => {
            onPlan(answered(plan, yes, refuse));
            onClose();
          }}
        />
      );
    case 'paper':
      return <PaperDialog plan={plan} onClose={onClose} />;
    case 'send':
      return (
        <SendPlan
          plan={plan}
          account={account}
          onClose={onClose}
          onSend={() => {
            onPlan({ ...plan, sent: account ? 'sent' : 'kept' });
            onClose();
          }}
        />
      );
    case 'stop':
      return (
        <StopLight
          count={items.filter((i) => ['offered', 'accepted'].includes(i.state)).length}
          begun={items.find((i) => i.begun)}
          onClose={onClose}
          onStop={(reason) => {
            onPlan({
              ...plan,
              state: 'stopped',
              answered: `أوقفتها أنت، الآن: ${reason}`,
              items: items.map((i) =>
                ['offered', 'accepted'].includes(i.state) ? { ...i, state: 'cancelled' } : i,
              ),
            });
            onClose();
          }}
        />
      );
    case undefined:
      return null;
  }
}
