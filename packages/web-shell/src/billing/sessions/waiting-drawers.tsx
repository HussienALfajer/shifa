// «بانتظار الموافقة» of «الصناديق» (slice A-13-03; drawing `A13Drawers`, approved 2026-12-26; spec A-13
// criterion 24): every counted drawer that waits for a decision, of any day, the oldest count first, over
// the session's branch or every branch the reader approves in. The page's own dialogs decide.
import type { Schemas } from '@shifa/api-client-ts';
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import {
  Badge,
  Button,
  Callout,
  Card,
  SegmentedControl,
  SkeletonGroup,
  SkeletonText,
  WaitingNote,
} from '@shifa/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { useMyClinics } from '../../account/data.ts';
import { dayIn, dayMonth } from '../../appointments/time.ts';
import type { ShellClient } from '../../client.ts';
import { useShell } from '../../providers.tsx';
import { dayName, todayIn } from '../../scheduling/format.ts';
import { billingKey, QUIET, useBranchContexts } from '../data.ts';
import { type Session, settleDrawer } from '../drawer/drawer-data.ts';
import { timeIn } from '../format.ts';
import type { BillingPlace } from '../frame.tsx';
import { type BillingText, useBillingText } from '../text.ts';
import { ApproveDialog, DetailsDialog } from './session-dialogs.tsx';
import { cashierOf, hoursOf } from './sessions-view.ts';

/** The reader approves in some branches only, and none of them is the one worked in. */
class NotHere extends Error {}

type WaitingSessions = Schemas['WaitingSessions'];

async function readWaiting(api: ShellClient['api'], branchId: string | null) {
  const { data, response } = await api.GET('/billing/sessions/waiting', {
    params: { query: branchId === null ? {} : { branchId } },
  });
  return { data, status: response.status };
}

/** Every branch asked for by itself: a session in one branch reads the others only so. */
async function readEach(api: ShellClient['api'], ids: readonly string[]): Promise<Session[]> {
  const answers = await Promise.all(ids.map((id) => readWaiting(api, id)));
  // A branch where they do not approve answers as if it did not exist.
  const found = answers.flatMap(({ data, status }) => {
    if (data) return [data];
    if (status === 404) return [];
    throw new Error('GET /billing/sessions/waiting failed');
  });
  return found
    .flatMap((d: WaitingSessions) => d.sessions)
    .sort((a, b) => Date.parse(a.countedAt ?? '') - Date.parse(b.countedAt ?? ''));
}

export interface WaitingScope {
  view: 'waiting' | 'day';
  /** Every branch: none is chosen, or the reports' strip, which counts them all, led here. */
  all: boolean;
  show: (view: 'waiting' | 'day') => void;
}

export function useWaitingScope(place: BillingPlace): WaitingScope {
  const search: Record<string, unknown> = useSearch({ strict: false });
  const navigate = useNavigate();
  return {
    view: search['view'] === 'waiting' && place.access.approve ? 'waiting' : 'day',
    all:
      place.branches.length > 1 &&
      (place.session.branchId === null || search['branches'] === 'all'),
    show: (view) => {
      void navigate({
        to: '.',
        search: {
          ...(view === 'waiting' ? { view } : {}),
          ...(search['branches'] === 'all' ? { branches: 'all' } : {}),
        },
        replace: true,
      });
    },
  };
}

function useWaitingDrawers(place: BillingPlace, all: boolean) {
  const { shell } = useShell();
  const { tenantId, session, branches, branchId } = place;
  const each = all && session.branchId !== null;
  // Which branches there are comes with the member's clinics.
  const { isPending } = useMyClinics(session);
  return useQuery({
    queryKey: [...billingKey(tenantId), 'sessions', 'waiting', all ? 'all' : branchId, each],
    queryFn: async (): Promise<Session[]> => {
      if (each)
        return readEach(
          shell.api,
          branches.map((b) => b.id),
        );
      const { data, status } = await readWaiting(shell.api, all ? null : branchId);
      if (status === 403 || status === 404) throw new NotHere();
      if (!data) throw new Error('GET /billing/sessions/waiting failed');
      return data.sessions;
    },
    enabled: place.access.approve && !isPending,
    staleTime: 0,
    ...QUIET,
  });
}

/** «بانتظار الموافقة N» and «حسب اليوم». */
export function SessionsViews({ place, scope }: { place: BillingPlace; scope: WaitingScope }) {
  const text = useBillingText();
  const { data } = useWaitingDrawers(place, scope.all);
  const count = data?.length ?? 0;
  const waiting = text('sessionsViewWaiting');
  return (
    <SegmentedControl
      aria-label={text('sessionsView')}
      className="self-start"
      value={scope.view}
      items={[
        { value: 'waiting', label: count > 0 ? `${waiting} ${String(count)}` : waiting },
        { value: 'day', label: text('sessionsViewDay') },
      ]}
      onValueChange={(value) => {
        scope.show(value === 'waiting' ? 'waiting' : 'day');
      }}
    />
  );
}

/** Why it waits, by its differences: short, over, both, or cash that came after the count. */
function whyOf(text: BillingText, { perCurrency }: Session) {
  const signs = perCurrency
    .filter((c) => c.overThreshold === true && c.difference !== undefined)
    .map((c) => (c.difference?.minor.startsWith('-') ? -1 : 1));
  const [short, over] = [signs.includes(-1), signs.includes(1)];
  if (short && over) return text('waitingMixed');
  if (short) return text('waitingShort');
  if (over) return text('waitingOver');
  return perCurrency.some((c) => (c.late ?? c.lateCounted) !== undefined)
    ? text('waitingLate')
    : text('waitingMixed');
}

type Open = { kind: 'approve' | 'details'; session: Session } | null;

export function WaitingDrawers({ place, scope }: { place: BillingPlace; scope: WaitingScope }) {
  const text = useBillingText();
  const queryClient = useQueryClient();
  const read = useWaitingDrawers(place, scope.all);
  const [open, setOpen] = useState<Open>(null);
  const [done, setDone] = useState<string | null>(null);
  const sessions = read.data ?? [];
  const ids = [...new Set(sessions.map((s) => s.branchId))].sort();
  const contexts = useBranchContexts(place.tenantId, ids);
  const contextOf = (branchId: string) => contexts[ids.indexOf(branchId)]?.data;
  const zoneOf = (branchId: string) => contextOf(branchId)?.timeZone ?? DEFAULT_TIME_ZONE;
  const settle = () => settleDrawer(queryClient, place.tenantId);

  if (read.error instanceof NotHere)
    return (
      <Callout tone="info" title={text('waitingDenied')} data-kind="waiting-denied">
        {text('waitingDeniedText')}
      </Callout>
    );
  if (read.isError)
    return (
      <Callout
        tone="danger"
        title={text('waitingFailed')}
        action={
          <Button size="sm" variant="secondary" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        }
      >
        {text('waitingFailedText')}
      </Callout>
    );
  if (read.data === undefined)
    return (
      <Card className="p-4">
        <SkeletonGroup label={text('loadingSessions')}>
          <SkeletonText lines={5} />
        </SkeletonGroup>
      </Card>
    );
  return (
    <>
      {done !== null && <Callout tone="success">{done}</Callout>}
      {sessions.length === 0 ? (
        <WaitingNote icon="check-circle">{text('waitingEmpty')}</WaitingNote>
      ) : (
        <Card className="overflow-hidden">
          <ul aria-label={text('sessionsViewWaiting')} className="m-0 list-none p-0">
            {sessions.map((session) => {
              const name = cashierOf(text, session);
              const zone = zoneOf(session.branchId);
              const day = `${dayName(session.branchDay)} ${dayMonth(session.branchDay)}`;
              const branch = place.branches.find((b) => b.id === session.branchId)?.name;
              const { countedAt } = session;
              const countedOn = countedAt === null ? null : dayIn(countedAt, zone);
              // Never approved by its own cashier, still theirs to read.
              const own = contextOf(session.branchId)?.session?.id === session.id;
              const kind = own ? 'details' : 'approve';
              return (
                <li
                  key={session.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border-default px-4 py-3 first:border-t-0"
                >
                  <div className="flex min-w-(--shifa-width-60) flex-1 flex-col">
                    <b className="text-body leading-body font-semibold wrap-anywhere">
                      {text('waitingDrawer', { name })}
                    </b>
                    <span className="text-caption leading-body text-text-muted tabular-nums">
                      {[
                        day,
                        ...(place.branches.length > 1 && branch !== undefined ? [branch] : []),
                        ...(countedAt === null || countedOn === null
                          ? []
                          : [
                              countedOn === session.branchDay
                                ? text('waitingCounted', { time: timeIn(countedAt, zone) })
                                : text('waitingCountedOn', {
                                    date: dayMonth(countedOn),
                                    time: timeIn(countedAt, zone),
                                  }),
                            ]),
                        ...(own ? [text('sessionsOwnAwaiting')] : []),
                      ].join(' · ')}
                    </span>
                  </div>
                  <Badge tone="warning">{whyOf(text, session)}</Badge>
                  {!place.access.support && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="max-lg:min-h-(--shifa-button-height)"
                      aria-label={text(own ? 'waitingDetailsOf' : 'waitingReviewOf', { name, day })}
                      onClick={() => {
                        setDone(null);
                        setOpen({ kind, session });
                      }}
                    >
                      {text(own ? 'sessionsDetails' : 'waitingReview')}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {open?.kind === 'approve' && (
        <ApproveDialog
          session={open.session}
          zone={zoneOf(open.session.branchId)}
          onDecided={(decision) => {
            const name = cashierOf(text, open.session);
            setOpen(null);
            setDone(text(decision === 'approved' ? 'approveDone' : 'recountDone', { name }));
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
          hours={hoursOf(text, open.session, {
            zone: zoneOf(open.session.branchId),
            today: todayIn(zoneOf(open.session.branchId)),
            viewed: open.session.branchDay,
          })}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </>
  );
}
