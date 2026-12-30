// One plan (slice B-02-03; design/screens/dental-plans/draft, offered, accepted, part, read, no-prices): its
// phases, what it comes to beside them, and the questions about it. Who does not write it reads it.
import { isAsked, PLAN_LIMITS } from '@shifa/dental-plans';
import { Button, Card, CardBody, EmptyState } from '@shifa/ui';
import { useEffect, useState } from 'react';
import type { BookPatient } from '../../appointments/book/book-appointment.tsx';
import type { Alert } from '../alerts.tsx';
import type { MoneyActs } from '../charging/plan-money.tsx';
import type { TeethPage } from '../teeth/use-teeth.ts';
import { AddDialog } from './add-dialog.tsx';
import { AnswerDialog } from './answer-dialog.tsx';
import { askedOf } from './answers.ts';
import { type AppAsk, AppCard } from './app-card.tsx';
import { SendDialog, WithdrawDialog } from './app-dialogs.tsx';
import { BookFromPlan, bookable } from './book-from-plan.tsx';
import type { PatientPlans } from './data.ts';
import { DiscountDialog } from './discount-dialog.tsx';
import {
  again,
  canMove,
  editOf,
  isStuck,
  led,
  moved,
  nextOf,
  type Plan,
  type PlanItem,
  removed,
  shownOf,
  tidy,
  waysOf,
} from './draft.ts';
import { PlanNotices } from './notices.tsx';
import { OfferDialog } from './offer-dialog.tsx';
import { PaperDialog } from './paper-dialog.tsx';
import type { PlanWords } from './place.ts';
import { type Act, Phases, type RowActs } from './rows.tsx';
import { StopDialog } from './stop-dialog.tsx';
import { type PlanAsk, SumCard } from './sum-card.tsx';
import type { PlansPage } from './use-plans.ts';

type Open =
  | PlanAsk
  | AppAsk
  | { readonly discount: PlanItem | null }
  /** With the clinic's list as the plan's own branch prices it. */
  | { readonly add: PlanItem | null; readonly data: PatientPlans };

/** What can be done with a treatment that is not settled; the server says the same (spec B-02a, 6–8). */
function actsFor(plan: Plan, item: PlanItem): ReadonlyMap<Act, boolean> | null {
  if (isStuck(plan, item)) return new Map([['remove', true]]);
  const edit = editOf(plan);
  if (!edit.items.some((i) => i.id === item.id)) return null;
  if (item.state === 'declined') return new Map([['again', true]]);
  return new Map<Act, boolean>([
    ...(item.net === undefined ? [] : [['discount', true] as const]),
    ['instead', waysOf(edit, item.id) < PLAN_LIMITS.choices.max],
    ...(item.choice?.recommended === false ? [['lead', true] as const] : []),
    ...(canMove(edit, item.id, -1, plan) ? [['sooner', true] as const] : []),
    ...(canMove(edit, item.id, 1, plan) ? [['later', true] as const] : []),
    ['remove', true],
  ]);
}

export function PlanView({
  page,
  plan,
  data,
  words,
  tenantId,
  patient,
  books,
  zone,
  isMinor,
  teeth,
  alerts,
  failed,
  online,
  isBehind,
  money,
  onAsking,
}: {
  page: PlansPage;
  plan: Plan;
  data: PatientPlans;
  words: PlanWords;
  tenantId: string;
  patient: BookPatient;
  /** The member books what the patient accepted. */
  books: boolean;
  zone: string;
  isMinor: boolean;
  /** The teeth of an open visit, where a treatment for a tooth is planned on it too. */
  teeth: TeethPage | null;
  alerts: readonly Alert[];
  /** What goes on working when the plans cannot be read. */
  failed: string;
  online: boolean;
  /** Something was planned or written since the plans were read. */
  isBehind: boolean;
  /** An agreement on it, and a stop that needs an invoice reduced. */
  money: MoneyActs;
  /** A question is open: what it is about is not read again under it. */
  onAsking: (is: boolean) => void;
}) {
  const { text, at } = words;
  const [open, setOpen] = useState<Open | null>(money.asksRest ? 'stop' : null);
  const { isEditing } = page;
  // What another device changed is read first: nothing is done with this one.
  const isClash = page.conflict !== null;
  const disabled = !online || page.busy !== null;
  const draft = isEditing ? plan.draftOf : null;
  const shown = shownOf(plan, draft);
  const isPriced = (draft ?? plan).totals !== undefined;
  const close = () => {
    setOpen(null);
  };
  /** Planned on the teeth, or taken out of a plan, since they were read. */
  const openAdd = async (beside: PlanItem | null) => {
    const now = isBehind ? await page.reread() : data;
    const priced = now && (await page.pricedFor(plan.branchId, now));
    if (!priced) {
      page.tell({ tone: 'danger', title: text('plansFailedTitle'), words: failed });
      return;
    }
    setOpen({ add: beside, data: priced });
  };
  const isAsking = open !== null;
  useEffect(() => {
    onAsking(isAsking);
    return () => {
      onAsking(false);
    };
  }, [isAsking, onAsking]);

  const on = (act: Act, item: PlanItem) => {
    const edit = editOf(plan);
    const { id, name } = item;
    const about = { name, at: at(item) };
    switch (act) {
      case 'discount':
        setOpen({ discount: item });
        return;
      case 'instead':
        void openAdd(item);
        return;
      case 'lead':
        void page.change(led(edit, id), text('didRecommend', about));
        return;
      case 'sooner':
      case 'later':
        void page.change(moved(edit, id, act === 'later' ? 1 : -1, plan), text('didMove', about));
        return;
      case 'again':
        void page.change(again(edit, id), text('didAgain', about));
        return;
      case 'remove':
        // What the teeth no longer allow is not in the change already: there is nothing to bring back.
        if (isStuck(plan, item)) void page.change(tidy(edit, plan), text('didRemove', about));
        else void page.takeOut(removed(edit, id, plan), name, text('didRemove', about));
    }
  };
  const acts: RowActs | null =
    isEditing && !isClash ? { of: (item) => actsFor(plan, item), on, disabled } : null;
  const asked = (nextOf(plan) ?? plan).items.some((i) => isAsked(i) && i.state === 'draft');
  const { offer } = plan;
  return (
    <>
      <PlanNotices page={page} plan={plan} words={words} online={online} />
      <div className="flex min-w-0 flex-col gap-5 lg:flex-row lg:items-start">
        {/* On a phone what it comes to stands before its treatments. */}
        <div className="flex min-w-0 flex-col gap-4 lg:order-last lg:w-(--shifa-width-90) lg:shrink-0">
          <SumCard
            plan={plan}
            draft={draft}
            isEditing={isEditing}
            acts={
              isClash
                ? null
                : {
                    ...{ edit: page.startEditing, disabled, agree: money.agree },
                    ask: (what) => {
                      if (what === 'stop' && money.stop !== null) money.stop();
                      else setOpen(what);
                    },
                    stops: money.stop !== null,
                    books: books && plan.stopped === null && bookable(plan.items).length > 0,
                  }
            }
            words={words}
            tenantId={tenantId}
            zone={zone}
          />
          {offer !== null && (
            <AppCard {...{ plan, zone, text, disabled }} onAsk={isClash ? undefined : setOpen} />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {shown.phases.length === 0 ? (
            <Card>
              <CardBody>
                <EmptyState
                  icon="list"
                  title={text('emptyPlanTitle')}
                  description={isEditing ? text('emptyPlanText') : undefined}
                />
              </CardBody>
            </Card>
          ) : (
            <Phases phases={shown.phases} acts={acts} words={words} zone={zone} />
          )}
          {acts !== null && (
            <div className="flex flex-wrap gap-2">
              <Button startIcon="plus" disabled={disabled} onClick={() => void openAdd(null)}>
                {text('addTreatment')}
              </Button>
              {isPriced && asked && (
                <Button
                  variant="ghost"
                  disabled={disabled}
                  onClick={() => {
                    setOpen({ discount: null });
                  }}
                >
                  {text('totalDiscount')}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
      {open === 'offer' && (
        <OfferDialog {...{ page, plan, words, tenantId, zone, online }} onClose={close} />
      )}
      {open === 'answer' && offer !== null && (
        <AnswerDialog
          {...{ page, isMinor, words, online }}
          asked={askedOf(plan, offer)}
          onClose={close}
        />
      )}
      {open === 'book' && (
        <BookFromPlan
          {...{ patient, words, online }}
          of={{
            ...{ branchId: plan.branchId, items: plan.items },
            dentist: { id: plan.dentist.active ? plan.dentist.id : null, name: plan.dentist.name },
          }}
          onRead={page.reread}
          onClose={close}
        />
      )}
      {open === 'send' && <SendDialog {...{ page, plan, words, zone, online }} onClose={close} />}
      {open === 'withdraw' && <WithdrawDialog {...{ page, plan, words, online }} onClose={close} />}
      {open === 'paper' && offer !== null && (
        <PaperDialog {...{ offer, tenantId, text, online }} onClose={close} />
      )}
      {open === 'stop' && <StopDialog {...{ page, plan, words, zone, online }} onClose={close} />}
      {open !== null && typeof open === 'object' && 'discount' in open && (
        <DiscountDialog
          {...{ page, plan, words, tenantId, online }}
          item={open.discount}
          onClose={close}
        />
      )}
      {open !== null && typeof open === 'object' && 'add' in open && (
        <AddDialog
          {...{ page, plan, teeth, alerts, words, online }}
          data={open.data}
          instead={open.add}
          onClose={close}
        />
      )}
    </>
  );
}
