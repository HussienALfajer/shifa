// «ردود جديدة من التطبيق» (slice B-02-05; spec B-02a criteria 20, 25; design/screens/dental-plans/answers,
// answers-none): what patients answered from their phones and nobody followed up yet, those who took back a
// treatment that is still booked first. Opened from the home page; it has no entry in the menu.
import { Button, Callout, Card, EmptyState } from '@shifa/ui';
import { Link, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useActiveClinic, useSignedIn } from '../account/data.ts';
import { DEFAULT_ZONE, useOnline } from '../appointments/book/use-booking.ts';
import { AppointmentDrawer } from '../appointments/detail/detail-drawer.tsx';
import { usePlanWords } from '../clinical/plans/place.ts';
import { PageDenied, PageFailed, PageHead, PageLoading } from '../clinical/printing/page-parts.tsx';
import { isSupport } from '../guard.ts';
import { useNow } from '../messaging/reception-frame.tsx';
import { holds } from '../patients/data.ts';
import type { SessionView } from '../session.ts';
import { AnswerRow, type RowActs } from './answer-row.tsx';
import { type AppAnswer, type FollowedUp, opensAnswers, useAnswers, useFollowUp } from './data.ts';
import { type Clock, momentOf, nameOf, sexOf, useAnswersText } from './words.ts';

function SaidCallout({
  said,
  clock,
  onOpen,
}: {
  said: FollowedUp | null;
  clock: Clock;
  /** The plan of one that left the list, perhaps by a slip. */
  onOpen: (answer: AppAnswer) => void;
}) {
  const text = useAnswersText();
  if (said === null) return null;
  const name = nameOf(text, said.answer);
  switch (said.kind) {
    case 'done':
      return (
        <Callout
          tone="success"
          action={
            <Button
              size="sm"
              aria-label={text('openPlanOf', { name })}
              onClick={() => {
                onOpen(said.answer);
              }}
            >
              {text('openPlan')}
            </Button>
          }
        >
          {text('wentOut', { name, sex: sexOf(said.answer) })}
        </Callout>
      );
    case 'first': {
      const who = said.byName ?? text('formerMember');
      return (
        <Callout tone="info" icon="user">
          {text('wasFirst', { who, name, when: momentOf(text, said.at, clock) })}
        </Callout>
      );
    }
    case 'gone':
      return <Callout tone="info">{text('gone', { name })}</Callout>;
    case 'forbidden':
      return <Callout tone="warning">{text('forbidden', { name })}</Callout>;
    case 'lost':
      return <Callout tone="danger">{text('notKept', { name })}</Callout>;
  }
}

function Answers({ session, isReadOnly }: { session: SessionView; isReadOnly: boolean }) {
  const text = useAnswersText();
  const { at } = usePlanWords();
  const router = useRouter();
  const tenantId = session.tenantId ?? '';
  const branchId = session.branchId ?? null;
  const online = useOnline();
  const clock = { zone: DEFAULT_ZONE, now: useNow() };
  const { data, isError, refetch } = useAnswers(tenantId, branchId, !isReadOnly);
  const { busy, said, followUp } = useFollowUp(tenantId, branchId);
  const [opened, setOpened] = useState<{ answer: AppAnswer; id: string } | null>(null);
  const branches = useActiveClinic(session)?.branches ?? [];
  // «كل الفروع»: whose patient it is decides who calls and where they come.
  const branchOf = (answer: AppAnswer) =>
    branchId === null && branches.length > 1
      ? (branches.find((b) => b.id === answer.branchId)?.name ?? '')
      : '';
  const open = ({ patient, planId }: AppAnswer) => {
    void router.navigate({
      to: '/patients/$id',
      params: { id: patient.id },
      search: { tab: 'plans', plan: planId },
    } as never);
  };
  const acts: RowActs | null = isReadOnly
    ? null
    : {
        open,
        openAppointment: holds(session, 'appointments.view')
          ? (answer) => {
              if (answer.takesBack) setOpened({ answer, id: answer.takesBack.id });
            }
          : null,
        followUp: (answer) => void followUp(answer),
        isLocked: !online || busy !== null,
      };

  let body = <PageLoading />;
  if (data === undefined) {
    if (isError) body = <PageFailed title={text('failedTitle')} retry={() => void refetch()} />;
  } else if (data.rows.length === 0) {
    body = (
      <EmptyState
        icon="check"
        headingLevel={2}
        title={text('emptyTitle')}
        description={text('emptyText')}
      />
    );
  } else {
    body = (
      <Card className="px-4 py-0">
        <ul
          aria-label={text('listLabel')}
          className="m-0 flex list-none flex-col divide-y divide-border-default p-0"
        >
          {data.rows.map((answer) => (
            <AnswerRow
              key={answer.id}
              answer={answer}
              branch={branchOf(answer)}
              at={at}
              clock={clock}
              acts={acts}
              isBusy={busy === answer.id}
            />
          ))}
        </ul>
      </Card>
    );
  }

  return (
    <>
      {isReadOnly && (
        <Callout tone="info" title={text('supportTitle')}>
          {text('supportText')}
        </Callout>
      )}
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('offlineText')}
        </Callout>
      )}
      {online && isError && data !== undefined && (
        <Callout
          tone="warning"
          title={text('oldTitle')}
          action={
            <Button size="sm" onClick={() => void refetch()}>
              {text('retry')}
            </Button>
          }
        >
          {text('oldText')}
        </Callout>
      )}
      <div role="status" className="contents">
        <SaidCallout said={said} clock={clock} onOpen={open} />
      </div>
      {body}
      {data !== undefined && data.count > data.rows.length && data.rows.length > 0 && (
        <p className="m-0 text-caption leading-body text-text-muted">
          {text('shownOf', { shown: data.rows.length, count: data.count })}
        </p>
      )}
      {opened !== null && (
        <AppointmentDrawer
          branchId={opened.answer.branchId}
          id={opened.id}
          onClose={() => {
            setOpened(null);
            // Cancelled there, it is not what the row waits for any more.
            void refetch();
          }}
        />
      )}
    </>
  );
}

export function PlanAnswersPage() {
  const text = useAnswersText();
  const session = useSignedIn();
  return (
    <AppFrame current="home" title="" description="">
      <PageHead
        from={
          <Link key="home" to="/">
            {text('home')}
          </Link>
        }
        title={text('title')}
        text={text('text')}
      />
      {session !== undefined && opensAnswers(session) ? (
        <Answers session={session} isReadOnly={isSupport(session)} />
      ) : (
        <PageDenied title={text('deniedTitle')} text={text('deniedText')} />
      )}
    </AppFrame>
  );
}
