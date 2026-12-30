// «تقديم العرض للمريض» (slice B-02-03; spec B-02a criteria 9, 11, 12; design/screens/dental-plans/offer,
// expired): what the patient is asked now and until when. The prices that were on the screen go with
// it: one that moved meanwhile is shown before anything is offered.
import { counted, isAsked, PLAN_LIMITS } from '@shifa/dental-plans';
import { Callout, NumberInput, useToast } from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { addDays, fullDate, todayIn } from '../../appointments/time.ts';
import { useShell } from '../../providers.tsx';
import { daysBetween } from '../../scheduling/format.ts';
import { clinicalKey } from '../data.ts';
import { numberWords } from '../documents/text.ts';
import { Ask, Line } from './ask.tsx';
import { nextOf, type Plan } from './draft.ts';
import { type PlanWords, sumsOf } from './place.ts';
import { type Said, SaidCallout } from './said.tsx';
import { Sums } from './sums.tsx';
import type { PlansPage } from './use-plans.ts';

const DAYS = PLAN_LIMITS.offerDays;
/** Half an hour: a change in the settings reaches the next offers the same morning. */
const DAYS_KEPT = 30 * 60_000;

/**
 * How many days the clinic's offers hold, as the paper of this one would say. That read is audited as one
 * of the chart, so its days, which are the clinic's and nothing of the patient, are kept for the next offer.
 */
function useUsualDays(tenantId: string, plan: Plan): number | null {
  const { shell } = useShell();
  const { data } = useQuery({
    queryKey: [...clinicalKey(tenantId), 'plan-days', plan.branchId],
    queryFn: async () => {
      const { data: preview } = await shell.api.GET('/clinical/plans/{id}/paper', {
        params: { path: { id: plan.id }, query: {} },
      });
      const page = preview?.page;
      if (!page?.offer) throw new Error('GET /clinical/plans/:id/paper failed');
      // It counts both ends; an offer holds so many days after today.
      return daysBetween(todayIn(page.timeZone), page.offer.validUntil) - 1;
    },
    ...{ staleTime: DAYS_KEPT, gcTime: DAYS_KEPT, retry: false },
    ...{ refetchOnWindowFocus: false, refetchOnReconnect: false },
  });
  return data !== undefined && data >= DAYS.min && data <= DAYS.max ? data : null;
}

export function OfferDialog({
  page,
  plan,
  words,
  tenantId,
  zone,
  online,
  onClose,
}: {
  page: PlansPage;
  plan: Plan;
  words: PlanWords;
  tenantId: string;
  zone: string;
  online: boolean;
  onClose: () => void;
}) {
  const { text, money } = words;
  const toast = useToast();
  const usual = useUsualDays(tenantId, plan);
  const [typed, setTyped] = useState<number | null | undefined>(undefined);
  const [said, setSaid] = useState<Said | null>(null);
  const [isSending, setSending] = useState(false);
  const days = typed === undefined ? (usual ?? DAYS.usual) : typed;
  const isInRange = days !== null && Number.isInteger(days) && days >= DAYS.min && days <= DAYS.max;
  const lastDay = isInRange ? addDays(todayIn(zone), days) : null;
  const asked = (nextOf(plan) ?? plan).items.filter((i) => isAsked(i) && i.state === 'draft');
  const moved =
    plan.offer === null
      ? []
      : asked.flatMap(({ id, name, unitPrice: to }) => {
          const from = plan.items.find((i) => i.id === id)?.unitPrice;
          if (from === undefined || to === undefined) return [];
          if (from.minor === to.minor && from.currency === to.currency) return [];
          return [{ id, line: text('movedLine', { name, from: money(from), to: money(to) }) }];
        });

  const offer = async () => {
    if (lastDay === null) return;
    setSaid(null);
    setSending(true);
    const { id, version } = plan;
    const seen = asked.flatMap((i) => (i.net === undefined ? [] : [{ id: i.id, net: i.net }]));
    const did = text('didOffer');
    const end = await page.write({
      ...{ name: 'offer', planId: id, did, what: [id, version, lastDay, seen] },
      ask: (api, commandId) =>
        api.POST('/clinical/plans/{id}/offer', {
          params: { path: { id } },
          body: { commandId, expectVersion: version, validUntil: lastDay, seen },
        }),
      own: ({ code }) => code === 'stale',
    });
    if (end.kind === 'ok') {
      const { offer: made } = end.plan;
      page.stopEditing();
      if (made !== null)
        toast.show({
          type: 'success',
          title: text('offered', { number: numberWords(made.number) }),
        });
      onClose();
      return;
    }
    if (end.kind === 'told') {
      onClose();
      return;
    }
    const { refused } = end;
    if (refused?.code === 'stale') {
      // The same plan at other prices is looked at again; a plan somebody changed is not offered.
      const fresh = await page.reread();
      const isSame = fresh?.plans.some((p) => p.id === id && p.version === version) === true;
      if (!isSame) {
        page.tellConflict(id, did);
        onClose();
        return;
      }
      setSaid({ tone: 'warning', words: text('priceMoved') });
    } else {
      if (refused?.code === 'record_ended' || refused?.code === 'service_off') await page.reread();
      setSaid(end.said);
    }
    setSending(false);
  };
  return (
    <Ask
      title={text(
        plan.renewal !== null && plan.draftOf === null ? 'offerDialogAgain' : 'offerDialogTitle',
      )}
      about={text('offerDialogText')}
      ok={text('offerOk')}
      off={!online || !isInRange || asked.length === 0}
      no={text('offerNo')}
      busy={isSending}
      onOk={() => void offer()}
      onClose={onClose}
      text={text}
    >
      {said !== null && <SaidCallout said={said} />}
      <Sums sums={sumsOf(counted(asked))} words={words} />
      {moved.length > 0 && (
        <Callout title={text('movedTitle', { count: moved.length })}>
          {moved.map(({ id, line }) => (
            <span key={id} className="block">
              {line}
            </span>
          ))}
        </Callout>
      )}
      {plan.items.some((i) => i.state === 'accepted' || i.state === 'done') && (
        <Line icon="info">{text('offerKeeps')}</Line>
      )}
      <NumberInput
        label={text('validFor')}
        unit={text('daysUnit')}
        value={days}
        disabled={isSending}
        error={isInRange ? undefined : text('daysWrong', { min: DAYS.min, max: DAYS.max })}
        hint={
          lastDay === null
            ? undefined
            : usual === null
              ? text('lastDay', { date: fullDate(lastDay) })
              : text('lastDayUsual', { date: fullDate(lastDay), days: usual })
        }
        onValueChange={setTyped}
      />
    </Ask>
  );
}
