// «توثيق حسابي» at `/account/verification` (slice A-11a-03; `A11Verify`, approved 2026-12-24; spec
// A-11a criteria 1 to 6, 49, 51): once for every clinic. Before it nothing in the doctor's work
// changes; after it a change waits for the platform while patients read what was approved.
import { VERIFICATION_RULES } from '@shifa/contracts';
import { Badge, type BadgeProps, Button, Callout, cn } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { useProfile, useSignedIn } from '../account/data.ts';
import { useOnline } from '../appointments/book/use-booking.ts';
import { dayDate } from '../auth/dates.ts';
import { Panel } from '../clinical/panel.tsx';
import { CheckList } from '../public-page/check-list.tsx';
import { Failed, Loading } from '../public-page/frame.tsx';
import { ltr, specialtyWord, usePublicPageText } from '../public-page/text.ts';
import { type Details, isDoctor, useVerification, type Verification } from './data.ts';
import { DoctorFrame } from './frame.tsx';
import type { Mode } from './request-draft.ts';
import { RequestForm } from './request-form.tsx';
import { isoDay, useVerificationText, whenWords } from './text.ts';

type StateKey = Verification['state'];
const STATE = {
  not_sent: ['neutral', 'minus', 'stateNotSent'],
  in_review: ['info', 'clock', 'stateInReview'],
  returned: ['warning', 'warning', 'stateReturned'],
  verified: ['success', 'check-circle', 'stateVerified'],
  stopped: ['danger', 'x-circle', 'stateStopped'],
} as const satisfies Record<StateKey, readonly [BadgeProps['tone'], BadgeProps['icon'], string]>;

function Head({
  state,
  caption,
  children,
}: {
  state: StateKey;
  caption: string;
  children?: ReactNode;
}) {
  const text = useVerificationText();
  const [tone, icon, word] = STATE[state];
  return (
    <Panel
      title={text('title')}
      caption={caption}
      action={
        <Badge tone={tone} icon={icon}>
          {text(word)}
        </Badge>
      }
      data-testid="verification-head"
    >
      {children}
    </Panel>
  );
}

function StartCard({ onStart }: { onStart: () => void }) {
  const text = useVerificationText();
  const online = useOnline();
  return (
    <Head state="not_sent" caption={text('startText')}>
      <CheckList
        rows={[
          { key: 'seen', ok: true, title: text('startSeen'), detail: text('startSeenText') },
          { key: 'same', ok: true, title: text('startSame'), detail: text('startSameText') },
          {
            key: 'private',
            ok: true,
            title: text('startPrivate'),
            detail: text('startPrivateText', { days: VERIFICATION_RULES.identityDays }),
          },
        ]}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" disabled={!online} onClick={onStart}>
          {text('start')}
        </Button>
        <span className="text-caption leading-body text-text-muted">
          {text('startNeeds', { minutes: 5 })}
        </span>
      </div>
    </Head>
  );
}

/** Where the request stands: sent, with the platform, verified. */
function Steps({ sentAt, returned }: { sentAt: string; returned: boolean }) {
  const text = useVerificationText();
  const steps = [
    { title: text('stepSent'), detail: whenWords(text, sentAt), reached: true },
    returned
      ? { title: text('stepReturned'), reached: true }
      : { title: text('stepReviewing'), detail: text('stepReviewingText'), reached: true },
    { title: text('stepVerified'), reached: false },
  ];
  return (
    <ol
      aria-label={text('steps')}
      className="m-0 flex list-none flex-col gap-3 p-0 md:flex-row md:gap-1"
    >
      {steps.map((step, i) => (
        <li
          key={step.title}
          aria-current={i === 1 ? 'step' : undefined}
          className="flex min-w-0 flex-1 flex-col gap-1 text-data leading-body"
        >
          <span
            aria-hidden="true"
            className={cn(
              'h-1 rounded-pill',
              step.reached ? 'bg-brand-primary' : 'bg-border-default',
            )}
          />
          <span className="font-semibold">{step.title}</span>
          {step.detail !== undefined && (
            <span className="text-caption leading-body text-text-muted">{step.detail}</span>
          )}
        </li>
      ))}
    </ol>
  );
}

function useLicenceEnd() {
  const text = useVerificationText();
  return ({ licenceEndsOn }: Details, endsIn: number | null): string => {
    if (licenceEndsOn === null) return text('factNoEnd');
    const date = isoDay(licenceEndsOn);
    if (endsIn === null) return text('factEnds', { date });
    return endsIn < 0 ? text('factEnded', { date }) : text('factEndsIn', { date, count: endsIn });
  };
}

function FactsCard({
  approved,
  endsIn,
  onEdit,
}: {
  approved: Details;
  endsIn: number | null;
  /** None while a change waits. */
  onEdit: (() => void) | undefined;
}) {
  const text = useVerificationText();
  const page = usePublicPageText();
  const online = useOnline();
  const end = useLicenceEnd();
  const facts = [
    { label: text('factName'), value: approved.name },
    {
      label: text('factSpecialty'),
      value: specialtyWord(page, approved.specialty),
      under: text('factSpecialtyText'),
    },
    {
      label: text('factLicence'),
      value: ltr(approved.licenceNumber),
      under: end(approved, endsIn),
    },
  ];
  return (
    <Panel
      title={text('factsTitle')}
      action={
        onEdit && (
          <Button size="sm" disabled={!online} onClick={onEdit}>
            {text('factsEdit')}
          </Button>
        )
      }
    >
      <dl className="m-0 flex flex-col divide-y divide-border-default">
        {facts.map((fact) => (
          <div
            key={fact.label}
            className="flex gap-4 py-3 text-data leading-body first:pt-0 last:pb-0"
          >
            <dt className="w-(--shifa-width-24) shrink-0 text-text-muted">{fact.label}</dt>
            <dd className="m-0 flex min-w-0 flex-1 flex-col">
              <span className="font-semibold break-words">{fact.value}</span>
              {fact.under !== undefined && (
                <span className="text-caption leading-body text-text-muted">{fact.under}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

function StoppedCard({ state, name }: { state: Verification; name: string }) {
  const text = useVerificationText();
  return (
    <Head state="stopped" caption={name}>
      <Callout tone="danger" icon="x-circle" title={text('stoppedTitle')}>
        {state.reason !== null && (
          <span className="block">{text('stoppedReason', { reason: state.reason })}</span>
        )}
        <span className="block">{text('stoppedText')}</span>
      </Callout>
    </Head>
  );
}

function VerifiedPage({ state, open }: { state: Verification; open: (mode: Mode) => void }) {
  const text = useVerificationText();
  const online = useOnline();
  const { approved, licenceEndsIn: endsIn, pending } = state;
  if (!approved) return null;
  const date = approved.licenceEndsOn === null ? '' : isoDay(approved.licenceEndsOn);
  const renew = pending === null && endsIn !== null;
  return (
    <>
      <Head state="verified" caption={approved.name}>
        {pending !== null ? (
          <Callout tone="info" icon="clock" title={text('changeTitle')}>
            {text('changeText')}
          </Callout>
        ) : renew ? (
          <Callout
            tone="warning"
            icon="clock"
            title={text(endsIn < 0 ? 'endedTitle' : 'soonTitle', { date })}
          >
            {text('soonText')}
          </Callout>
        ) : (
          <Callout
            tone="success"
            title={
              state.verifiedAt === null
                ? text('stateVerified')
                : text('verifiedTitle', { date: dayDate(Date.parse(state.verifiedAt)) })
            }
          >
            {text('verifiedText')}
          </Callout>
        )}
        {renew && (
          <div>
            <Button
              variant="primary"
              disabled={!online}
              onClick={() => {
                open('renew');
              }}
            >
              {text('renew')}
            </Button>
          </div>
        )}
      </Head>
      <FactsCard
        approved={approved}
        endsIn={endsIn}
        onEdit={
          pending === null
            ? () => {
                open('edit');
              }
            : undefined
        }
      />
    </>
  );
}

function Whole({ state, name }: { state: Verification; name: string }) {
  const text = useVerificationText();
  const [open, setOpen] = useState<Mode | null>(null);
  const { pending, approved } = state;
  const close = () => {
    setOpen(null);
  };
  if (state.state === 'stopped') return <StoppedCard state={state} name={approved?.name ?? name} />;
  if (pending?.state === 'returned') {
    const back = state.papers.filter((p) => p.state === 'returned').length;
    const all = back === state.papers.length;
    return (
      <RequestForm
        key="returned"
        state={state}
        mode="returned"
        name={name}
        onSent={close}
        head={(note) => (
          <Head state="returned" caption={pending.details.name}>
            {note ??
              (back > 0 && (
                <Callout tone="warning" title={text('returnedTitle', { count: back })}>
                  {text(all ? 'returnedAllText' : 'returnedText')}
                </Callout>
              ))}
            <Steps sentAt={pending.sentAt} returned />
          </Head>
        )}
      />
    );
  }
  if (state.state === 'verified') {
    if (pending !== null || (open !== 'edit' && open !== 'renew'))
      return <VerifiedPage state={state} open={setOpen} />;
    return (
      <RequestForm
        key={open}
        state={state}
        mode={open}
        name={name}
        onSent={close}
        onBack={close}
        head={(note) => (
          <Head state="verified" caption={approved?.name ?? name}>
            {note}
          </Head>
        )}
      />
    );
  }
  if (pending !== null)
    return (
      <Head state="in_review" caption={pending.details.name}>
        <Callout
          tone="info"
          icon="clock"
          title={text('reviewTitle', { when: whenWords(text, pending.sentAt) })}
        >
          {text('reviewText')}
        </Callout>
        <Steps sentAt={pending.sentAt} returned={false} />
      </Head>
    );
  // Papers waiting from an earlier visit: the form at once.
  if (open === null && !state.papers.some((p) => p.state === 'ready'))
    return (
      <StartCard
        onStart={() => {
          setOpen('first');
        }}
      />
    );
  return (
    <RequestForm
      key="first"
      state={state}
      mode="first"
      name={name}
      onSent={close}
      head={(note) => (
        <Head state="not_sent" caption={name}>
          {note}
        </Head>
      )}
    />
  );
}

export function VerifyPage() {
  const text = useVerificationText();
  const session = useSignedIn();
  const read = useVerification(isDoctor(session));
  const profile = useProfile(session?.userId ?? '');
  let body: ReactNode;
  if (read.data && !profile.isPending)
    body = <Whole state={read.data} name={profile.data?.name ?? ''} />;
  else if (read.isError) body = <Failed retry={() => void read.refetch()} />;
  else body = <Loading />;
  return (
    <DoctorFrame tab="verify" deniedTitle={text('deniedVerifyTitle')}>
      {body}
    </DoctorFrame>
  );
}
