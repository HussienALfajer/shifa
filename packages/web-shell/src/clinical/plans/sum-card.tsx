// Beside a plan (slice B-02-03; design/screens/dental-plans/draft, offered, accepted, no-prices, stopped):
// what it comes to, until when it holds, how the patient answered, and what can be done now.
import { Badge, Button, Card, CardBody, CardHeader } from '@shifa/ui';
import type { ReactNode } from 'react';
import { fullDate } from '../../appointments/time.ts';
import { dayIn, timeIn } from '../../billing/format.ts';
import { useChargingText } from '../charging/words.ts';
import { numberWords } from '../documents/text.ts';
import { Line } from './ask.tsx';
import type { Plan, PlanDraft } from './draft.ts';
import { PLAN_TONE } from './other-plans.tsx';
import type { PlanWords } from './place.ts';
import { PlanTotals, Worth } from './sums.tsx';
import type { PlansText } from './words.ts';

export type PlanAsk = 'offer' | 'answer' | 'paper' | 'stop' | 'book';
export interface SumActs {
  /** One of the questions about the whole plan. */
  readonly ask: (what: PlanAsk) => void;
  readonly edit: () => void;
  /** Something of it waits for an appointment, and the member books. */
  readonly books: boolean;
  /** «اتفاق تقسيط»; null: nothing of it can be agreed on, or not by this member. */
  readonly agree: (() => void) | null;
  /** Something charged waits, so the stop reduces its invoice. */
  readonly stops: boolean;
  /** Waiting for an answer, or without a connection. */
  readonly disabled: boolean;
}

type PlanAnswerRow = Plan['answers'][number];

function answerWords(words: PlanWords, { answers, offer }: Plan, zone: string): string | null {
  const [last] = answers;
  if (last === undefined) return null;
  const said = saidWords(words, last, zone);
  // They answered an offer before this one: this one they have not seen yet.
  return offer === null || last.offerNumber === offer.number
    ? said
    : words.text('answerOnOffer', { said, number: numberWords(last.offerNumber) });
}
/** Who recorded an answer, how and when; reception is not told which guardian gave it. */
export function saidWords(
  { text }: PlanWords,
  {
    at,
    how,
    byName,
    guardian = null,
  }: Pick<PlanAnswerRow, 'at' | 'how' | 'byName'> & Partial<Pick<PlanAnswerRow, 'guardian'>>,
  zone: string,
): string {
  const when = { date: fullDate(dayIn(at, zone)), time: timeIn(at, zone) };
  if (how === 'app') return text('answerApp', when);
  const said = { ...when, name: byName ?? text('formerMember') };
  if (guardian === null) return text(how === 'signed' ? 'answerSigned' : 'answerSpoken', said);
  return text(how === 'signed' ? 'answerGuardianSigned' : 'answerGuardianSpoken', {
    ...{ ...said, guardian: guardian.name, relation: text(`kin_${guardian.relation}`) },
  });
}

/** The dentist's and reception's. */
export function AgreeButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  const text = useChargingText();
  return (
    <Button startIcon="wallet-money" disabled={disabled} onClick={onClick}>
      {text('agree')}
    </Button>
  );
}

function Acts({
  plan,
  isEditing,
  acts: { ask, edit, books, agree, stops, disabled },
  words: { text },
}: {
  plan: Plan;
  isEditing: boolean;
  acts: SumActs;
  words: PlanWords;
}) {
  const { allowed, offer, state } = plan;
  const writer = allowed.includes('write');
  const isOver = state === 'completed' || state === 'stopped';
  const waits = plan.items.some((i) => i.state === 'offered');
  const answers = allowed.includes('answer') && !isEditing;
  const renews = plan.renewal !== null && writer && !isEditing;
  const press = (what: PlanAsk) => () => {
    ask(what);
  };
  return (
    <div className="flex flex-col gap-2">
      {isEditing && (
        <Button
          variant="primary"
          size="lg"
          // Without a change there is nothing new to ask.
          disabled={disabled || !allowed.includes('offer') || plan.totals === undefined}
          onClick={press('offer')}
        >
          {text(offer === null ? 'offerIt' : 'offerNew')}
        </Button>
      )}
      {answers && waits && (
        <Button variant="primary" size="lg" disabled={disabled} onClick={press('answer')}>
          {text('recordAnswer')}
        </Button>
      )}
      {books && !isEditing && (
        <Button
          startIcon="calendar-plus"
          {...(answers && waits ? {} : { variant: 'primary', size: 'lg' })}
          disabled={disabled}
          onClick={press('book')}
        >
          {text('bookFromPlan')}
        </Button>
      )}
      {agree !== null && !isEditing && <AgreeButton disabled={disabled} onClick={agree} />}
      {renews && (
        <Button
          variant="primary"
          size="lg"
          disabled={disabled || !allowed.includes('offer') || plan.totals === undefined}
          onClick={press('offer')}
        >
          {text('offerAgain')}
        </Button>
      )}
      {writer && !isEditing && !isOver && (
        <Button disabled={disabled} onClick={edit}>
          {text('editPlan')}
        </Button>
      )}
      {/* The paper holds the prices: only who sees them opens it. */}
      {offer !== null && !isEditing && state !== 'stopped' && plan.totals !== undefined && (
        <Button startIcon="printer" disabled={disabled} onClick={press('paper')}>
          {text('printOffer')}
        </Button>
      )}
      {/* They changed their mind before anything was done. */}
      {answers && !waits && (
        <Button variant="ghost" disabled={disabled} onClick={press('answer')}>
          {text('recordAnswer')}
        </Button>
      )}
      {(stops || allowed.includes('stop')) && (offer === null || !isEditing) && (
        <Button variant="ghost" disabled={disabled} onClick={press('stop')}>
          {text('stopPlan')}
        </Button>
      )}
    </div>
  );
}

/** What a plan comes to, in its card: the dentist's and reception's. */
export function SumFrame({
  title,
  state,
  text,
  children,
}: {
  title: string;
  state: Plan['state'];
  text: PlansText;
  children: ReactNode;
}) {
  return (
    <Card>
      <section data-testid="plan-sums" className="contents">
        <CardHeader
          title={title}
          headingLevel={3}
          actions={
            <span data-testid="plan-state">
              <Badge tone={PLAN_TONE[state]}>{text(`plan_${state}`)}</Badge>
            </span>
          }
        />
        <CardBody className="gap-3">{children}</CardBody>
      </section>
    </Card>
  );
}

export function SumCard({
  plan,
  draft,
  isEditing,
  acts,
  words,
  tenantId,
  zone,
}: {
  plan: Plan;
  /** What is in front of the member instead of what was offered. */
  draft: PlanDraft | null;
  isEditing: boolean;
  /** Null: nothing is done from here now. */
  acts: SumActs | null;
  words: PlanWords;
  tenantId: string;
  zone: string;
}) {
  const { text, off } = words;
  const { offer, state, stopped } = plan;
  const { totals, totalDiscounts } = draft ?? plan;
  const isLive = ['offered', 'accepted', 'part'].includes(state) && !isEditing;
  const waits = plan.items.some((i) => i.state === 'offered');
  const answered = answerWords(words, plan, zone);
  return (
    <SumFrame
      title={
        offer === null || isEditing
          ? text('sumTitle')
          : text('offerTitle', { number: numberWords(offer.number) })
      }
      state={state}
      text={text}
    >
      {totals === undefined ? (
        <p className="m-0 text-caption leading-body text-text-muted">{text('noPrices')}</p>
      ) : (
        <PlanTotals totals={totals} isEditing={isEditing} words={words} />
      )}
      {(totalDiscounts ?? []).map((d) => (
        <Line key={d.currency} icon="minus">
          {text('ofTotalDiscount', { amount: off(d, d.currency) })}
        </Line>
      ))}
      {isLive && offer !== null && (
        <Line icon="calendar">
          {waits ? text('validUntil', { date: fullDate(offer.validUntil) }) : text('pricesHold')}
        </Line>
      )}
      {answered !== null && !isEditing && <Line icon="check">{answered}</Line>}
      {stopped !== null && (
        <Line icon="info">
          {text('stoppedBy', {
            name: stopped.byName ?? text('formerMember'),
            date: fullDate(dayIn(stopped.at, zone)),
            reason: stopped.reason,
          })}
        </Line>
      )}
      {state === 'draft' && <Line icon="info">{text('draftHelp')}</Line>}
      {acts !== null && <Acts plan={plan} isEditing={isEditing} acts={acts} words={words} />}
      {totals !== undefined && totals.length > 0 && (
        <Worth
          key={plan.id}
          totals={totals}
          tenantId={tenantId}
          branchId={plan.branchId}
          zone={zone}
          words={words}
        />
      )}
    </SumFrame>
  );
}
