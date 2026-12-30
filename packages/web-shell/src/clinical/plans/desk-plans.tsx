// «الخطط» at reception (slice B-02-05; spec B-02a criteria 22, 23; design/screens/dental-plans/desk, desk-offered,
// desk-expired, desk-missed, desk-none): what was offered, its prices and the patient's answers, for who does
// not open the record, and with nothing of it: the answer taken, the paper printed and the appointment made.
import { Button, Callout, Card, CardBody, EmptyState, Skeleton, SkeletonGroup } from '@shifa/ui';
import { useState } from 'react';
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { dayIn, fullDate, todayIn } from '../../appointments/time.ts';
import { PlanMoney } from '../charging/plan-money.tsx';
import { numberWords } from '../documents/text.ts';
import { listed } from '../teeth/text.ts';
import { AnswerDialog } from './answer-dialog.tsx';
import { askedAtDesk } from './answers.ts';
import { Line } from './ask.tsx';
import { answersPlansOf, BookFromPlan, bookable, booksPlansOf } from './book-from-plan.tsx';
import { type DeskPlan, inPhases } from './draft.ts';
import { OtherPlans } from './other-plans.tsx';
import { PaperDialog } from './paper-dialog.tsx';
import { type PlanPatient, type PlanWords, usePlanWords } from './place.ts';
import { Phases } from './rows.tsx';
import { SaidCallout } from './said.tsx';
import { AgreeButton, SumFrame, saidWords } from './sum-card.tsx';
import { PlanTotals, Worth } from './sums.tsx';
import { useDeskPlans } from './use-desk.ts';

type DeskAsk = 'answer' | 'book' | 'paper';

/** What stands above it: what the patient did not come to, and what they can no longer accept. */
function Notices({ plan, words, zone }: { plan: DeskPlan; words: PlanWords; zone: string }) {
  const { text, at } = words;
  const missed = Map.groupBy(
    bookable(plan.items).filter((i) => i.missedAt !== null),
    (i) => dayIn(i.missedAt ?? '', zone),
  );
  return (
    <>
      {[...missed].map(([day, items]) => (
        <Callout key={day} tone="warning" title={text('missedTitle', { date: fullDate(day) })}>
          {text('missedText', {
            count: items.length,
            what: listed(items.map((i) => `${i.name} ${at(i)}`)),
          })}
        </Callout>
      ))}
      {plan.items.some((i) => i.state === 'expired') && (
        <Callout
          tone="warning"
          title={
            plan.state === 'expired'
              ? text('expiredTitle', { date: fullDate(plan.validUntil) })
              : undefined
          }
        >
          {text('deskExpiredText', { doctor: plan.dentistName })}
        </Callout>
      )}
    </>
  );
}

function DeskSums({
  plan,
  may,
  disabled,
  words,
  tenantId,
  zone,
  agree,
  onAsk,
}: {
  plan: DeskPlan;
  /** What of the plan this member does; the server asks again. */
  may: { readonly answer: boolean; readonly book: boolean };
  disabled: boolean;
  words: PlanWords;
  tenantId: string;
  zone: string;
  /** «اتفاق تقسيط»; null: nothing of it can be agreed on, or not by this member. */
  agree: (() => void) | null;
  onAsk: (what: DeskAsk) => void;
}) {
  const { text } = words;
  const { state, items, totals, answered, dentistName } = plan;
  const waits = items.some((i) => i.state === 'offered');
  const answers =
    may.answer &&
    todayIn(zone) <= plan.validUntil &&
    askedAtDesk(plan).items.length > 0 &&
    state !== 'stopped';
  const books = may.book && state !== 'stopped' && bookable(items).length > 0;
  const isLive = ['offered', 'accepted', 'part'].includes(state);
  const press = (what: DeskAsk) => () => {
    onAsk(what);
  };
  return (
    <SumFrame
      title={text('offerTitle', { number: numberWords(plan.offerNumber) })}
      state={state}
      text={text}
    >
      {totals === undefined ? (
        <p className="m-0 text-caption leading-body text-text-muted">{text('noPrices')}</p>
      ) : (
        <PlanTotals totals={totals} isEditing={false} words={words} />
      )}
      {isLive && (
        <Line icon="calendar">
          {waits ? text('validUntil', { date: fullDate(plan.validUntil) }) : text('pricesHold')}
        </Line>
      )}
      {answered !== null && <Line icon="check">{saidWords(words, answered, zone)}</Line>}
      <Line icon="user">{dentistName}</Line>
      <div className="flex flex-col gap-2 empty:hidden">
        {books && (
          <Button
            variant="primary"
            size="lg"
            startIcon="calendar-plus"
            disabled={disabled}
            onClick={press('book')}
          >
            {text('bookFromPlan')}
          </Button>
        )}
        {answers && waits && (
          <Button
            variant={books ? 'secondary' : 'primary'}
            size="lg"
            disabled={disabled}
            onClick={press('answer')}
          >
            {text('recordAnswer')}
          </Button>
        )}
        {agree !== null && <AgreeButton disabled={disabled} onClick={agree} />}
        {/* The paper holds the prices; one of an offer that is over is no use to the patient. */}
        {totals !== undefined && state !== 'stopped' && state !== 'expired' && (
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
      </div>
      {totals !== undefined && totals.length > 0 && (
        <Worth key={plan.id} {...{ totals, tenantId, zone, words }} branchId={plan.branchId} />
      )}
    </SumFrame>
  );
}

export function DeskPlans({
  tenantId,
  patient,
  planId,
  zone,
  isMinor,
  isOff,
}: {
  tenantId: string;
  patient: PlanPatient;
  /** The plan its address names; null: the newest open one. */
  planId: string | null;
  zone: string;
  isMinor: boolean;
  /** The clinic has the dental pack no more: what was offered stays to be read. */
  isOff: boolean;
}) {
  const words = usePlanWords(patient);
  const { text } = words;
  const online = useOnline();
  const session = useSignedIn();
  const branches = useActiveClinic(session)?.branches ?? [];
  const page = useDeskPlans({ tenantId, patientId: patient.id }, words, planId);
  const [open, setOpen] = useState<DeskAsk | 'others' | null>(null);
  const { plan, plans, state, problem, busy } = page;
  const [isMoney, setMoney] = useState(false);
  // An agreement or a stop is asked in the place of the plan: it stays the one in front.
  const planOn = plan?.id;
  const { choose } = page;
  const onMoney = (is: boolean) => {
    if (is && planOn !== undefined) choose(planOn);
    setMoney(is);
  };
  const close = () => {
    setOpen(null);
  };
  if (state === 'denied')
    return (
      <EmptyState
        headingLevel={2}
        icon="eye-slash"
        title={text('deskDeniedTitle')}
        description={text('deskDeniedText')}
      />
    );
  if (state === 'failed')
    return (
      <div data-testid="plans">
        <Callout
          tone="danger"
          title={text('plansFailedTitle')}
          action={
            <Button size="sm" onClick={() => void page.reread()}>
              {text('retry')}
            </Button>
          }
        >
          {text('plansFailedChart')}
        </Callout>
      </div>
    );
  if (state === 'loading')
    return (
      <SkeletonGroup label={text('loadingPlans')} className="flex flex-col gap-4">
        <Skeleton shape="block" className="h-(--shifa-size-dialog)" />
      </SkeletonGroup>
    );
  const branch = branches.length > 1 && branches.find((b) => b.id === plan?.branchId)?.name;
  const may = {
    answer: !isOff && plan !== null && answersPlansOf(session, plan.branchId),
    book: !isOff && plan !== null && booksPlansOf(session, plan.branchId),
  };
  return (
    <div data-testid="plans" className="flex min-w-0 flex-col gap-4">
      {plan !== null && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
            <h2 className="m-0 min-w-0 text-heading-sm leading-heading font-semibold">
              {plan.name}
            </h2>
            {branch !== false && branch !== undefined && (
              <span className="text-caption leading-body text-text-muted">{branch}</span>
            )}
          </div>
          {plans.length > 1 && (
            <Button
              size="sm"
              startIcon="list"
              disabled={isMoney}
              onClick={() => {
                setOpen('others');
              }}
            >
              {text('patientPlans', { count: plans.length })}
            </Button>
          )}
        </div>
      )}
      {isOff && (
        <Callout tone="info" title={text('offTitle')}>
          {text('offText')}
        </Callout>
      )}
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('deskOfflineText')}
        </Callout>
      )}
      {problem !== null && <SaidCallout said={problem} />}
      {plan === null ? (
        <Card>
          <CardBody>
            <EmptyState
              icon="list"
              headingLevel={2}
              title={text('deskEmptyTitle')}
              description={text('deskEmptyText')}
            />
          </CardBody>
        </Card>
      ) : (
        <>
          <Notices plan={plan} words={words} zone={zone} />
          <PlanMoney
            key={plan.id}
            {...{ plan, words, tenantId, zone, online, isOff }}
            sex={patient.sex}
            isReading={busy !== null}
            disabled={busy !== null}
            hasAccount
            reread={page.reread}
            onMoney={onMoney}
          >
            {(money) => (
              <div className="flex min-w-0 flex-col gap-5 lg:flex-row lg:items-start">
                {/* On a phone what it comes to stands before its treatments. */}
                <div className="min-w-0 lg:order-last lg:w-(--shifa-width-90) lg:shrink-0">
                  <DeskSums
                    {...{ plan, may, words, tenantId, zone }}
                    disabled={!online || busy !== null}
                    agree={money.agree}
                    onAsk={setOpen}
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-4">
                  <Phases
                    phases={inPhases(plan.phases, plan.items)}
                    acts={null}
                    words={words}
                    zone={zone}
                  />
                </div>
              </div>
            )}
          </PlanMoney>
        </>
      )}
      {open === 'answer' && plan !== null && (
        <AnswerDialog
          {...{ page, isMinor, words, online }}
          asked={askedAtDesk(plan)}
          onClose={close}
        />
      )}
      {open === 'paper' && plan !== null && (
        <PaperDialog
          {...{ tenantId, text, online }}
          offer={{ number: plan.offerNumber, documentId: plan.documentId }}
          onClose={close}
        />
      )}
      {open === 'book' && plan !== null && (
        <BookFromPlan
          {...{ patient, words, online }}
          of={{
            ...{ branchId: plan.branchId, items: plan.items },
            dentist: { id: plan.dentistMemberId, name: plan.dentistName },
          }}
          onRead={page.reread}
          onClose={close}
        />
      )}
      {open === 'others' && plan !== null && (
        <OtherPlans
          plans={plans}
          openId={plan.id}
          words={words}
          onOpen={(id) => {
            page.choose(id);
            close();
          }}
          onClose={close}
        />
      )}
    </div>
  );
}
