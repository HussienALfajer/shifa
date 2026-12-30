// One plan (slice B-02-03; design/screens/dental-plans/draft, offered, accepted, part, read, no-prices): its
// phases, what it comes to beside them, and the questions about it. Who does not write it reads it.
import { isAsked, PLAN_LIMITS } from '@shifa/dental-plans';
import { Button, Card, CardBody, EmptyState } from '@shifa/ui';
import { useState } from 'react';
import type { Alert } from '../alerts.tsx';
import type { TeethPage } from '../teeth/use-teeth.ts';
import { AddDialog } from './add-dialog.tsx';
import { AnswerDialog } from './answer-dialog.tsx';
import type { PatientPlans } from './data.ts';
import { DiscountDialog } from './discount-dialog.tsx';
import {
  again,
  canMove,
  editOf,
  led,
  moved,
  nextOf,
  type Plan,
  type PlanItem,
  removed,
  shownOf,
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

type Open = PlanAsk | { readonly discount: PlanItem | null } | { readonly add: PlanItem | null };

/** What can be done with a treatment that is not settled; the server says the same (spec B-02a, 6–8). */
function actsFor(plan: Plan, item: PlanItem): ReadonlyMap<Act, boolean> | null {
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
  zone,
  isMinor,
  teeth,
  alerts,
  failed,
  online,
}: {
  page: PlansPage;
  plan: Plan;
  data: PatientPlans;
  words: PlanWords;
  tenantId: string;
  zone: string;
  isMinor: boolean;
  /** The teeth of an open visit, where a treatment for a tooth is planned on it too. */
  teeth: TeethPage | null;
  alerts: readonly Alert[];
  /** What goes on working when the plans cannot be read. */
  failed: string;
  online: boolean;
}) {
  const { text, at } = words;
  const [open, setOpen] = useState<Open | null>(null);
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
    if (page.isBehind && (await page.reread()) === null) {
      page.tell({ tone: 'danger', title: text('plansFailedTitle'), words: failed });
      return;
    }
    setOpen({ add: beside });
  };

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
        void page.takeOut(removed(edit, id, plan), name, text('didRemove', about));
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
        <div className="min-w-0 lg:order-last lg:w-(--shifa-width-80) lg:shrink-0">
          <SumCard
            plan={plan}
            draft={draft}
            isEditing={isEditing}
            acts={isClash ? null : { ask: setOpen, edit: page.startEditing, disabled }}
            words={words}
            tenantId={tenantId}
            zone={zone}
          />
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
            <Phases shown={shown} acts={acts} words={words} />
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
        <AnswerDialog {...{ page, plan, offer, isMinor, words, online }} onClose={close} />
      )}
      {open === 'paper' && offer !== null && (
        <PaperDialog {...{ offer, tenantId, text, online }} onClose={close} />
      )}
      {open === 'stop' && <StopDialog {...{ page, plan, words, online }} onClose={close} />}
      {open !== null && typeof open === 'object' && 'discount' in open && (
        <DiscountDialog
          {...{ page, plan, words, tenantId, online }}
          item={open.discount}
          onClose={close}
        />
      )}
      {open !== null && typeof open === 'object' && 'add' in open && (
        <AddDialog
          {...{ page, plan, data, teeth, alerts, words, online }}
          instead={open.add}
          onClose={close}
        />
      )}
    </>
  );
}
