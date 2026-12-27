// «الصناديق» (slice A-06-12; drawing `A06Sessions`, approved; spec A-06 criteria 24, 26, 46;
// gaps 40, 41; improvement 18): a branch day for accounts and the owner (`billing.cash.approve`).
// The day per currency, never netted; the day's sessions with their state and result; the
// approval of a difference above the threshold, a reminder for a session left open past its day,
// the Z report of a closed one. The branch and the day are chosen here (today at most). A support
// session reads with no action; a member without the key is told why. Online only (criterion 27).
// «بانتظار الموافقة» (A-13-03, `waiting-drawers.tsx`) is the other view, by `?view=waiting`.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import {
  Button,
  Callout,
  Card,
  DatePicker,
  EmptyState,
  RecordList,
  type RecordListItem,
  SegmentedControl,
  Skeleton,
  SkeletonGroup,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useBelowDesktop } from '../../auth/media.ts';
import { useKeptOverBranch } from '../../branch-change/rebuild.tsx';
import { useShell } from '../../providers.tsx';
import { clockIn, longDate, shortDate, todayIn } from '../../scheduling/format.ts';
import { useBillingContext } from '../data.ts';
import type { Session } from '../drawer/drawer-data.ts';
import { settleDrawer } from '../drawer/drawer-data.ts';
import { DrawerProblem } from '../drawer/drawer-problem.tsx';
import type { BillingFailure } from '../errors.ts';
import { timeIn } from '../format.ts';
import { BillingFrame, type BillingPlace } from '../frame.tsx';
import { amountText, roundingOf } from '../invoice/view.ts';
import { useBillingPrint } from '../print/use-print.tsx';
import { useBillingText } from '../text.ts';
import { DayCards } from './day-cards.tsx';
import { ApproveDialog, DetailsDialog } from './session-dialogs.tsx';
import { sessionWrites, useSessionDay } from './sessions-data.ts';
import { cashierOf, detailsOf, hoursOf, receiptsOf, resultOf } from './sessions-view.ts';
import { SessionsViews, useWaitingScope, WaitingDrawers } from './waiting-drawers.tsx';

interface Scope {
  branchId: string | null;
  date: string | null;
}

type Open = { kind: 'approve' | 'details'; session: Session } | null;
type Notice =
  | { kind: 'done'; words: string }
  | { kind: 'failed'; failure: BillingFailure }
  | { kind: 'printFailed' }
  | null;

/** The branch chosen here, or the frame's; the day chosen here, or today in the branch's zone. */
function useScope(place: BillingPlace, scope: Scope) {
  const branchId =
    scope.branchId !== null && place.branches.some((b) => b.id === scope.branchId)
      ? scope.branchId
      : place.branchId;
  const context = useBillingContext(place.tenantId, branchId, place.access.approve);
  const zone = context.data?.timeZone ?? DEFAULT_TIME_ZONE;
  const today = todayIn(zone);
  const date = scope.date !== null && scope.date <= today ? scope.date : today;
  const branchName = place.branches.find((b) => b.id === branchId)?.name ?? place.branchName;
  /** The viewer's own drawer not yet closed in the branch: never theirs to approve. */
  const ownId = context.data?.session?.id ?? null;
  return { branchId, branchName, zone, today, date, ownId, ready: context.data !== undefined };
}

export function BillingSessionsPage() {
  const text = useBillingText();
  const [branchId, setBranchId] = useState<string | null>(null);
  // The day outlives a change of branch; the branch chosen here does not (A-13-04).
  const [date, setDate] = useKeptOverBranch<string | null>('sessions.date', null);
  const scope: Scope = { branchId, date };
  const setScope = (next: Scope) => {
    setBranchId(next.branchId);
    setDate(next.date);
  };
  return (
    <BillingFrame
      tab="sessions"
      title={text('sessionsTitle')}
      subtitle={(place) => <SessionsSubtitle place={place} scope={scope} />}
    >
      {(place) => <SessionsViewed place={place} scope={scope} onScope={setScope} />}
    </BillingFrame>
  );
}

function SessionsSubtitle({ place, scope }: { place: BillingPlace; scope: Scope }) {
  const text = useBillingText();
  const s = useScope(place, scope);
  const waiting = useWaitingScope(place);
  if (!place.access.approve) return place.branchName;
  if (waiting.view === 'waiting')
    return text('waitingSub', {
      branch:
        waiting.all && place.branches.length > 1 ? text('waitingAllBranches') : place.branchName,
    });
  const date = longDate(s.date, s.today);
  return s.date === s.today
    ? text('sessionsSubToday', { branch: s.branchName, date, time: clockIn(s.zone) })
    : text('sessionsSubPast', { branch: s.branchName, date });
}

interface BodyProps {
  place: BillingPlace;
  scope: Scope;
  onScope: (scope: Scope) => void;
}

function SessionsViewed(props: BodyProps) {
  const { place } = props;
  const waiting = useWaitingScope(place);
  if (!place.access.approve) return <SessionsBody {...props} />;
  return (
    <>
      <SessionsViews place={place} scope={waiting} />
      {waiting.view === 'waiting' ? (
        <WaitingDrawers place={place} scope={waiting} />
      ) : (
        <SessionsBody {...props} />
      )}
    </>
  );
}

function SessionsBody({ place, scope, onScope }: BodyProps) {
  const text = useBillingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const stack = useBelowDesktop();
  const s = useScope(place, scope);
  const allowed = place.access.approve;
  const day = useSessionDay(place.tenantId, s.branchId, s.date, allowed && s.ready);
  const [open, setOpen] = useState<Open>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const prints = useBillingPrint();
  const printZ = async (sessionId: string) => {
    setNotice(null);
    if (!(await prints.z(sessionId, '80'))) setNotice({ kind: 'printFailed' });
  };
  const readOnly = place.access.support;
  if (!allowed) {
    return (
      <Card>
        <EmptyState
          headingLevel={2}
          icon="eye-slash"
          size="page"
          title={text('sessionsDeniedTitle')}
          description={text('sessionsDeniedText')}
        />
      </Card>
    );
  }
  const settle = () => settleDrawer(queryClient, place.tenantId);
  const remind = async (session: Session) => {
    setNotice(null);
    const outcome = await sessionWrites(shell.api).remind(session.id);
    setNotice(
      outcome.ok
        ? { kind: 'done', words: text('sessionsReminded', { name: cashierOf(text, session) }) }
        : { kind: 'failed', failure: outcome.failure },
    );
    void settle();
  };

  const tools = (
    <div className="flex flex-wrap items-end gap-4">
      {place.branches.length > 1 && (
        <SegmentedControl
          aria-label={text('sessionsBranch')}
          value={s.branchId}
          items={place.branches.map((b) => ({ value: b.id, label: b.name }))}
          onValueChange={(value) => {
            setNotice(null);
            onScope({ ...scope, branchId: value });
          }}
        />
      )}
      <DatePicker
        label={text('sessionsDay')}
        max={s.today}
        value={s.date}
        onValueChange={(value) => {
          if (value === null) return;
          setNotice(null);
          onScope({ ...scope, date: value });
        }}
      />
    </div>
  );

  const actionOf = (session: Session): RecordListItem['action'] => {
    if (readOnly) return undefined;
    const name = cashierOf(text, session);
    const details: RecordListItem['action'] = {
      label: text('sessionsDetails'),
      variant: 'secondary',
      onClick: () => {
        setOpen({ kind: 'details', session });
      },
    };
    switch (session.state) {
      case 'awaiting_approval':
        // Never approved by its own cashier, still theirs to read.
        if (session.id === s.ownId) return details;
        return {
          label: text('sessionsReview'),
          variant: 'primary',
          onClick: () => {
            setNotice(null);
            setOpen({ kind: 'approve', session });
          },
        };
      case 'not_closed':
        return {
          label: text('sessionsRemind', { name }),
          variant: 'secondary',
          onClick: () => void remind(session),
        };
      case 'closed':
        return {
          label: text('sessionsZ'),
          variant: 'secondary',
          onClick: () => void printZ(session.id),
        };
      case 'open':
      case 'counting':
        return details;
    }
  };

  let body;
  if (day.isError) {
    body = (
      <Card>
        <EmptyState
          headingLevel={2}
          icon="warning"
          size="page"
          title={text('sessionsFailedTitle')}
          description={text('sessionsFailedText')}
          actions={
            <Button variant="secondary" onClick={() => void day.refetch()}>
              {text('retry')}
            </Button>
          }
        />
      </Card>
    );
  } else if (!day.data) {
    body = (
      <SkeletonGroup label={text('loadingSessions')}>
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </SkeletonGroup>
    );
  } else {
    const d = day.data;
    const zone = d.timeZone;
    const awaitingCount = d.sessions.filter((x) => x.state === 'awaiting_approval').length;
    const items: RecordListItem[] = d.sessions.map((session) => ({
      id: session.id,
      title: cashierOf(text, session),
      avatarName: cashierOf(text, session),
      details: [
        ...detailsOf(text, session, { zone, today: s.today, viewed: d.date }),
        ...(session.state === 'awaiting_approval' && session.id === s.ownId
          ? [{ text: text('sessionsOwnAwaiting') }]
          : []),
      ],
      cells: [
        { text: resultOf(text, session) },
        { text: receiptsOf(text, session), kind: 'muted' },
      ],
      action: actionOf(session),
    }));
    body = (
      <>
        {d.sessions
          .filter((x) => x.state === 'not_closed')
          .map((x) => (
            <Callout
              key={x.id}
              tone="warning"
              data-kind="not-closed"
              title={text('sessionsNotClosedTitle', { name: cashierOf(text, x) })}
            >
              {text('sessionsNotClosedText', {
                date: shortDate(x.branchDay, s.today),
                time: timeIn(x.openedAt, zone),
              })}
            </Callout>
          ))}
        <Card>
          <section aria-labelledby="sessions-day" className="flex flex-col gap-3 p-4">
            <div className="flex flex-col gap-1">
              <h2 id="sessions-day" className="m-0 text-heading-sm font-semibold">
                {text('sessionsDayTitle')}
              </h2>
              <p className="m-0 text-data text-text-muted">{text('sessionsDaySub')}</p>
            </div>
            <DayCards day={d} />
            <p className="m-0 text-caption text-text-muted">
              {d.sessions.length === 0
                ? text('sessionsDayNone')
                : text('sessionsDayNote', {
                    ...roundingOf(text, d.roundingTotal),
                    nonCash: amountText(text, d.nonCash),
                  })}
            </p>
          </section>
        </Card>
        <section aria-labelledby="sessions-list" className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="sessions-list" className="m-0 text-heading-sm font-semibold">
              {text('sessionsListTitle')}
            </h2>
            <p className="m-0 text-data text-text-muted">
              {[
                text('sessionsListCount', { count: d.sessions.length }),
                ...(awaitingCount > 0
                  ? [text('sessionsListAwaiting', { count: awaitingCount })]
                  : []),
              ].join(' · ')}
            </p>
          </div>
          <RecordList
            aria-label={text('sessionsListTitle')}
            layout={stack ? 'stack' : 'table'}
            titleHeader={text('sessionsColCashier')}
            columns={[
              { header: text('sessionsColResult'), weight: 1.9 },
              { header: text('sessionsColReceipts'), weight: 0.8 },
            ]}
            items={items}
            empty={{
              title: text('sessionsEmptyTitle'),
              description: text('sessionsEmptyText'),
              icon: 'archive',
            }}
          />
        </section>
      </>
    );
  }

  return (
    <>
      {tools}
      {readOnly && (
        <Callout tone="info" title={text('sessionsSupportTitle')}>
          {text('sessionsSupportText')}
        </Callout>
      )}
      {notice?.kind === 'done' && <Callout tone="success">{notice.words}</Callout>}
      {notice?.kind === 'failed' && <DrawerProblem failure={notice.failure} />}
      {notice?.kind === 'printFailed' && (
        <Callout tone="danger" data-kind="print-failed">
          {text('printFailed')}
        </Callout>
      )}
      {body}
      {open?.kind === 'approve' && (
        <ApproveDialog
          session={open.session}
          zone={s.zone}
          onDecided={(decision) => {
            const name = cashierOf(text, open.session);
            setOpen(null);
            setNotice({
              kind: 'done',
              words: text(decision === 'approved' ? 'approveDone' : 'recountDone', { name }),
            });
            void settle();
          }}
          onStale={() => void settle()}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
      {open?.kind === 'details' && (
        <DetailsDialog
          session={open.session}
          hours={hoursOf(text, open.session, { zone: s.zone, today: s.today, viewed: s.date })}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </>
  );
}
