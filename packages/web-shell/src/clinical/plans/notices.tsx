// What stands above a plan when something about it is not usual (slice B-02-03; design/screens/dental-plans/
// conflict, left, expired, impossible): what happened, and the one thing to do about it.
import { Button, Callout } from '@shifa/ui';
import { fullDate } from '../../appointments/time.ts';
import { listed } from '../teeth/text.ts';
import type { Plan } from './draft.ts';
import type { PlanWords } from './place.ts';
import { SaidCallout } from './said.tsx';
import type { PlansPage } from './use-plans.ts';

export function PlanNotices({
  page,
  plan,
  words: { text, at },
  online,
}: {
  page: PlansPage;
  plan: Plan;
  words: PlanWords;
  online: boolean;
}) {
  const { conflict, problem, isEditing } = page;
  const isBusy = page.busy !== null;
  const lost = plan.items.filter((i) => i.state === 'impossible');
  const isOver = plan.state === 'completed' || plan.state === 'stopped';
  const again = problem?.again ?? null;
  return (
    <>
      {conflict !== null && (
        <Callout
          tone="warning"
          title={text('conflictTitle')}
          action={
            <Button
              size="sm"
              disabled={!online}
              loading={isBusy}
              onClick={() => void page.openNewer()}
            >
              {text('conflictOpen')}
            </Button>
          }
        >
          {text('conflictText', { what: conflict.did })}
        </Callout>
      )}
      {problem !== null && (
        <SaidCallout
          said={problem.said}
          action={
            again !== null && (
              <Button size="sm" disabled={!online} loading={isBusy} onClick={again}>
                {text('retry')}
              </Button>
            )
          }
        />
      )}
      {!plan.dentist.active && !isOver && (
        <Callout
          title={text('leftTitle', { name: plan.dentist.name })}
          action={
            plan.allowed.includes('take_over') && (
              <Button
                size="sm"
                disabled={!online}
                loading={page.busy === 'take-over'}
                onClick={() => void page.takeOver()}
              >
                {text('takeOver')}
              </Button>
            )
          }
        >
          {text('leftText')}
        </Callout>
      )}
      {plan.renewal !== null && plan.offer !== null && !isEditing && (
        <Callout
          tone="warning"
          title={
            plan.state === 'expired'
              ? text('expiredTitle', { date: fullDate(plan.offer.validUntil) })
              : undefined
          }
        >
          {text('expiredText')}
        </Callout>
      )}
      {lost.length > 0 && !isOver && (
        <Callout tone="danger" title={text('impossibleTitle', { count: lost.length })}>
          {text('impossibleText', { what: listed(lost.map((i) => `${i.name} ${at(i)}`)) })}
        </Callout>
      )}
      {isEditing && plan.offer !== null && conflict === null && (
        <Callout
          title={text('editsTitle')}
          action={
            <Button
              size="sm"
              disabled={!online}
              loading={page.busy === 'discard'}
              onClick={() => void page.undoEdit()}
            >
              {text('undoEdit')}
            </Button>
          }
        >
          {text('editsText')}
        </Callout>
      )}
    </>
  );
}
