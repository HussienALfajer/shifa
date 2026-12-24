// «سجل النداءات» at `/queue/calls` (slice A-10-05; drawing `A10CallLog`, approved 2026-12-24; spec A-10
// criteria 24, 42): today's calls of the branch and what each screen did with them, for `queue.view`;
// a doctor reads their own («سجل نداءاتي», `?from=mine&doctor=` from «دوري»). Live, and offline from
// what this device did. The URL holds the doctor's member id only.
import { Button, Callout, Card, EmptyState, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { type ReactNode, useEffect, useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useActiveClinic, useProfile, useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useWorkingBranch } from '../../appointments/branch.ts';
import { Crumbs } from '../../clinical/crumbs.tsx';
import { isSupport } from '../../guard.ts';
import { OfflineBanner } from '../../offline/banner.tsx';
import { type OutboxEntry, resultsOf } from '../../offline/store.ts';
import { useOffline } from '../../offline/use-offline.tsx';
import { useQueueToday } from '../../queue/data.ts';
import { Desk, isReceptionDesk } from '../../queue/desk.tsx';
import { RealtimeProvider, useShellRealtimeToken } from '../../realtime/index.ts';
import { clockIn, longDate, todayIn } from '../../scheduling/format.ts';
import type { SessionView } from '../../session.ts';
import { useVoiceText } from '../text.ts';
import { useCallLog, useReadBefore } from './data.ts';
import { Filters, More, NoCalls, Totals } from './parts.tsx';
import { deviceRows, offlineRows, rowOf, totalsOf } from './rows.ts';
import { LogTable } from './table.tsx';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A doctor on their own queue and nothing else in the clinic. */
const onlyOwn = (session: SessionView) =>
  !isSupport(session) &&
  !isReceptionDesk(session) &&
  session.roles.some((r) => r.tenantId === session.tenantId && r.role === 'doctor') &&
  session.roles.filter((r) => r.tenantId === session.tenantId).every((r) => r.role === 'doctor');

const Room = ({ children }: { children: ReactNode }) => (
  <Card className="p-(--shifa-card-padding)">{children}</Card>
);

function Loading() {
  const text = useVoiceText();
  return (
    <Room>
      <SkeletonGroup label={text('logLoading')}>
        <SkeletonText lines={8} />
      </SkeletonGroup>
    </Room>
  );
}

export function CallLogPage() {
  const text = useVoiceText();
  const session = useSignedIn();
  const branchId = useWorkingBranch();
  const fetchToken = useShellRealtimeToken();
  const search: { from?: unknown } = useSearch({ strict: false });
  if (!session) return null;
  const own = search.from === 'mine' || onlyOwn(session);
  let body: ReactNode;
  if (!session.permissions.includes('queue.view'))
    body = (
      <Room>
        <EmptyState
          icon="eye-slash"
          headingLevel={2}
          title={text('logDeniedTitle')}
          description={text('logDeniedText')}
        />
      </Room>
    );
  else if (branchId === null) body = <Loading />;
  else
    body = (
      <RealtimeProvider key={branchId} fetchToken={fetchToken} off={session.branchId === null}>
        <Desk session={session} branchId={branchId} askAtOnce={false}>
          {() => <LogBody session={session} branchId={branchId} own={own} />}
        </Desk>
      </RealtimeProvider>
    );
  return (
    <AppFrame current={own ? 'myQueue' : 'queue'} title="" description="">
      {body}
    </AppFrame>
  );
}

const TAKEN = new Set(['applied', 'replayed']);

/** The commands this device sent today or still holds. */
function useDeviceCommands() {
  const { db, outbox, resultsVersion } = useOffline();
  const [sent, setSent] = useState<readonly Pick<OutboxEntry, 'command' | 'view'>[]>([]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: read again once the outbox was sent.
  useEffect(() => {
    if (!db) return undefined;
    let left = false;
    resultsOf(db)
      .then((results) => {
        // What the server refused called nobody.
        if (!left) setSent(results.filter((r) => TAKEN.has(r.result.outcome)));
      })
      .catch(() => undefined);
    return () => {
      left = true;
    };
  }, [db, outbox, resultsVersion]);
  return [
    ...outbox.map((c) => ({ ...c, sent: false })),
    ...sent.map((c) => ({ command: c.command, view: c.view, sent: true })),
  ];
}

function LogBody({
  session,
  branchId,
  own,
}: {
  session: SessionView;
  branchId: string;
  own: boolean;
}) {
  const text = useVoiceText();
  const navigate = useNavigate();
  const search: { doctor?: unknown } = useSearch({ strict: false });
  const tenantId = session.tenantId ?? '';
  const memberId =
    typeof search.doctor === 'string' && UUID.test(search.doctor) ? search.doctor : null;
  const [unheard, setUnheard] = useState(false);
  const branchName = useActiveClinic(session)?.branches.find((b) => b.id === branchId)?.name ?? '';
  const me = useProfile(session.userId).data?.name ?? null;

  const online = useOnline();
  const desk = useOffline();
  const offline = !online || (desk.enabled && !desk.online);
  const commands = useDeviceCommands();
  const read = useCallLog(tenantId, branchId, { memberId, unheard });
  const today = useQueueToday(own ? '' : tenantId, branchId);
  const cards = (desk.local?.day ?? today.data?.day)?.cards ?? [];
  const inDay = [...new Map(cards.map((c) => [c.doctor.memberId, c.doctor.name]))].map(
    ([value, label]) => ({ value, label }),
  );
  const pages = read.data?.pages;
  const known = (pages ?? []).flatMap((page) => page.items).map(rowOf);
  const doctorName = inDay.find((d) => d.value === memberId)?.label ?? known[0]?.doctorName;
  // One who has no card today is chosen all the same, and can be let go.
  const doctors =
    memberId === null || inDay.some((d) => d.value === memberId)
      ? inDay
      : [...inDay, { value: memberId, label: doctorName ?? text('logOneDoctor') }];
  const readBefore = useReadBefore(tenantId, branchId, memberId);
  const before = offline ? readBefore() : null;
  const newest = pages?.[0] ?? before?.page;
  // Offline the unheard cannot be told: every call this page knows is shown.
  const rows = before
    ? offlineRows(
        deviceRows(commands, desk.local, me).filter(
          (r) => memberId === null || r.doctorName === doctorName,
        ),
        // Read before the link went: what this member called.
        before.calls
          .filter(
            ({ call, whole }) => !whole || memberId === null || call.doctorName === doctorName,
          )
          .map(({ call }) => rowOf(call))
          .filter((r) => own || r.calledBy === me),
      )
    : known;
  const zone =
    newest?.timeZone ??
    desk.local?.day.timeZone ??
    Intl.DateTimeFormat().resolvedOptions().timeZone;
  const voiceEnabled = newest?.voiceEnabled ?? desk.local?.day.voice.enabled ?? true;
  const totals = offline || !newest ? totalsOf(rows) : newest.summary;
  const title = text(own ? 'logMineTitle' : 'logTitle');
  const date = todayIn(zone);
  const total = unheard ? totals.unheard : null;

  let body: ReactNode;
  if (!newest && !offline)
    body = read.isError ? (
      <Room>
        <EmptyState
          icon="warning"
          headingLevel={2}
          title={text('logFailedTitle')}
          description={text('logFailedText')}
          actions={
            <Button variant="primary" onClick={() => void read.refetch()}>
              {text('retry')}
            </Button>
          }
        />
      </Room>
    ) : (
      <Loading />
    );
  else
    body = (
      <>
        {offline && (
          <Callout tone="warning" icon="wifi-slash" title={text('logOfflineTitle')}>
            {text('logOfflineText')}
          </Callout>
        )}
        {!voiceEnabled && (
          <Callout tone="info" title={text('logVoiceOffTitle')}>
            {text('logVoiceOffText')}
          </Callout>
        )}
        <Totals totals={totals} voiceEnabled={voiceEnabled} />
        <Filters
          doctors={own ? null : doctors}
          doctor={memberId}
          onDoctor={(doctor) => {
            void navigate({ to: '.', search: doctor === null ? {} : { doctor }, replace: true });
          }}
          unheard={voiceEnabled && !offline ? unheard : null}
          onUnheard={setUnheard}
        />
        {rows.length === 0 ? (
          <NoCalls unheard={unheard && !offline} ofOne={memberId !== null && !own} />
        ) : (
          <LogTable rows={rows} own={own} voiceEnabled={voiceEnabled} zone={zone} />
        )}
        {!offline && read.hasNextPage && (
          <More
            shown={rows.length}
            total={total ?? Math.max(totals.calls, rows.length)}
            busy={read.isFetchingNextPage}
            failed={read.isFetchNextPageError}
            onMore={() => void read.fetchNextPage()}
          />
        )}
        <p className="m-0 text-caption leading-body text-text-muted">
          {text(own ? 'logMineNoNames' : 'logNoNames')}
        </p>
      </>
    );
  return (
    <>
      <OfflineBanner />
      <Crumbs
        items={[
          own ? (
            <Link key="from" to="/queue/mine" className="font-medium text-brand-primary">
              {text('logMyQueue')}
            </Link>
          ) : (
            <Link key="from" to="/queue" className="font-medium text-brand-primary">
              {text('logBoard')}
            </Link>
          ),
          title,
        ]}
      />
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-heading-md leading-heading font-semibold">{title}</h1>
        <p className="m-0 text-data leading-body text-text-muted">
          {text('logSub', { date: longDate(date), branch: branchName, time: clockIn(zone) })}
        </p>
      </div>
      {body}
    </>
  );
}
