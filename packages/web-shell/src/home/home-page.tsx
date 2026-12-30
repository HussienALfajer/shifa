// «الرئيسية» (slice A-13-03), as the owner approved it on 2026-12-26 ("Shifa Screens · Clinic web",
// `A13Home`; docs/specs/platform/A-13-screen-contract.md; spec A-13): the day's figures, what waits for the
// member and, in «كل الفروع», each branch. The parts are the server's answer; the main button does not
// wait for it. Without a connection the last answer stays with its hour, or reception's device says its day.
import { Button, Callout, cn, PageBanner, WaitingNote } from '@shifa/ui';
import { type ReactNode, useId, useState } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useActiveClinic, useSignedIn } from '../account/data.ts';
import { buttonLinkClass } from '../admin/button-link.tsx';
import { useOnline } from '../appointments/book/use-booking.ts';
import { wallClock } from '../appointments/time.ts';
import { CodesLeftNotice } from '../auth/codes-left-notice.tsx';
import { BranchChangeNotice } from '../branch-change/notice.tsx';
import { BRANCHES, useLimit } from '../capabilities.ts';
import { isSupport } from '../guard.ts';
import { SessionEndsNotice } from '../idle-dialog.tsx';
import { holds } from '../patients/data.ts';
import { longDate, todayIn } from '../scheduling/format.ts';
import type { SessionView } from '../session.ts';
import { PROBLEM } from '../switcher/clinic-switcher.tsx';
import { useText } from '../text.ts';
import {
  has,
  type MainPath,
  mainKindOf,
  mainPathOf,
  opensHours,
  opensReport,
  type SecondPath,
  secondPathOf,
} from './access.ts';
import { AskBranch, type AskedBranch, Branches } from './branches.tsx';
import { useHome, useMinutesSince } from './data.ts';
import { useDeviceDay, zoneOf } from './device-day.ts';
import { receivedReport, useGoing } from './go.ts';
import { KeptChanges } from './kept-changes.tsx';
import { Received } from './received.tsx';
import { Setup } from './setup.tsx';
import { PartFailed, TodayFigures, TodaySkeleton } from './today.tsx';
import { Waiting, WaitingSkeleton } from './waiting.tsx';
import { useHomeText } from './words.ts';

const GO: Record<
  MainPath | SecondPath,
  'navQueue' | 'navMyQueue' | 'navBilling' | 'navReports' | 'navPapers'
> = {
  '/queue': 'navQueue',
  '/queue/mine': 'navMyQueue',
  '/billing': 'navBilling',
  '/reports': 'navReports',
  '/papers': 'navPapers',
};

const LARGE = 'min-h-(--shifa-size-control-lg) px-5 text-400 max-md:w-full';

function GoLink({
  to,
  variant,
  onOpen,
}: {
  to: MainPath | SecondPath;
  variant: 'primary' | 'secondary';
  onOpen: () => void;
}) {
  const text = useText();
  return (
    <a
      href={to}
      className={cn(buttonLinkClass(variant), LARGE)}
      onClick={(event) => {
        // A press with a key held opens a tab, as any link.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onOpen();
      }}
    >
      {text(GO[to])}
    </a>
  );
}

function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: string | undefined;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
        <h2 id={id} className="m-0 text-body leading-heading font-semibold">
          {title}
        </h2>
        {aside !== undefined && (
          <span className="text-caption leading-body text-text-muted tabular-nums">{aside}</span>
        )}
      </div>
      {children}
    </section>
  );
}

function Offline({
  minutes,
  device,
  onRetry,
}: {
  minutes: number;
  device: boolean;
  /** Where the page does not ask by itself (a support session). */
  onRetry: (() => void) | null;
}) {
  const text = useHomeText();
  const common = useText();
  return (
    <PageBanner
      tone="warning"
      icon="wifi-slash"
      title={text('offlineFor', { count: minutes })}
      action={
        onRetry !== null && (
          <Button size="sm" variant="secondary" onClick={onRetry}>
            {common('retry')}
          </Button>
        )
      }
    >
      {text(onRetry !== null ? 'tryAgain' : device ? 'offlineDevice' : 'offlineRetry')}
    </PageBanner>
  );
}

const TODAY = ['mine', 'queue', 'billing'] as const;
const TILES = { my_queue: 4, queue: 5, billing: 2 } as const;

function Home({ session }: { session: SessionView }) {
  const text = useHomeText();
  const common = useText();
  const support = isSupport(session);
  const clinic = useActiveClinic(session);
  const branchLimit = useLimit(session.tenantId, BRANCHES);
  const read = useHome(session, useOnline());
  const { home, offline, loading, failed, retry } = read;
  const minutes = useMinutesSince(offline);
  const device = useDeviceDay(session, offline);
  const [asking, setAsking] = useState(false);
  // The answer's own branch: every branch, when the member lost the one they worked in.
  const here = home === undefined ? (session.branchId ?? null) : home.branchId;
  // A support session is no member: its clinic's plan counts the branches.
  const solo = support
    ? (branchLimit?.used ?? home?.branches.length ?? 0) <= 1
    : clinic?.solo === true;
  const going = useGoing(session, { here: solo ? null : here, reload: retry });

  const all = here === null && !solo;
  const branches = clinic?.branches ?? [];
  const nameOf = (id: string) =>
    home?.branches.find((b) => b.branchId === id)?.name ??
    branches.find((b) => b.id === id)?.name ??
    '';
  // The board's own day, unless the page's last answer is newer or has more to say.
  const ownDay =
    offline &&
    device &&
    (home === undefined ||
      (!home.mine && !home.billing && device.until >= Date.parse(home.generatedAt)))
      ? device
      : null;
  const shown = ownDay
    ? { mine: null, queue: ownDay.queue, billing: null, timeZone: ownDay.timeZone }
    : home;
  const old = home !== undefined && (offline || failed);
  const parts = home?.failed ?? [];
  // «بقية الصفحة محدّثة» is said only when it is.
  const fresh = parts.length === 1 && !old;
  const dayFailed = ownDay ? [] : TODAY.filter((part) => parts.includes(part));
  const blocks = shown !== undefined && (shown.mine ?? shown.queue ?? shown.billing) !== null;
  const looking = offline && home === undefined && device === undefined;

  const received =
    home?.received ?? (has(session, 'owner', 'accountant') && holds(session, 'reports.finance'));
  const money = received && !loading;
  const asOf = ownDay
    ? text('fromDevice', {
        time: wallClock(new Date(ownDay.until).toISOString(), ownDay.timeZone),
      })
    : old
      ? text('asArrived', { time: wallClock(home.generatedAt, home.timeZone) })
      : undefined;
  const place = solo ? undefined : here === null ? common('switcherAllBranches') : nameOf(here);
  const caption = [
    longDate(ownDay?.day ?? home?.day ?? todayIn(zoneOf(home))),
    ...(place === undefined || place === '' ? [] : [place]),
    ...(home === undefined || old || ownDay || dayFailed.length > 0
      ? []
      : [text('updated', { time: wallClock(home.generatedAt, home.timeZone) })]),
  ].join(' · ');

  const main = mainPathOf(session, home);
  const second = secondPathOf(session, home);
  const asked: AskedBranch[] =
    home !== undefined && home.branches.length > 0
      ? home.branches.map(({ branchId, name, working, queue }) => ({
          id: branchId,
          name,
          day: queue && { working, waiting: queue.waiting },
        }))
      : branches.map(({ id, name }) => ({ id, name, day: null }));

  // One branch, or none known yet: a plain link.
  const asks = main === '/queue' && all && !offline && !support && asked.length > 1;

  const scope = solo
    ? text('receivedSolo')
    : here === null
      ? text('receivedAll')
      : text('receivedBranch', { branch: nameOf(here) });
  const showsToday =
    loading || looking || blocks || dayFailed.length > 0 || money || home === undefined;
  const problem = going.problem === undefined ? undefined : PROBLEM[going.problem];

  return (
    <AppFrame
      current="home"
      title=""
      description=""
      banner={
        minutes !== null ? (
          <Offline minutes={minutes} device={Boolean(device)} onRetry={support ? retry : null} />
        ) : (
          <KeptChanges key={session.branchId} session={session} onSent={read.refresh} />
        )
      }
    >
      <SessionEndsNotice />
      <BranchChangeNotice />
      <CodesLeftNotice />
      <div data-testid="home" aria-busy={going.busy} className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="flex min-w-(--shifa-width-60) flex-1 flex-col gap-1">
            <h1 className="m-0 text-heading-md leading-heading font-semibold">
              {common('homeTitle')}
            </h1>
            <p className="m-0 text-caption leading-body text-text-muted tabular-nums">{caption}</p>
          </div>
          {(main !== null || second !== null) && (
            <div className="flex flex-wrap gap-3 max-md:w-full max-md:flex-col">
              {main !== null &&
                (asks ? (
                  <Button
                    variant="primary"
                    size="lg"
                    endIcon="caret-down"
                    aria-haspopup="dialog"
                    className="max-md:w-full"
                    onClick={() => {
                      setAsking(true);
                    }}
                  >
                    {common(GO[main])}
                  </Button>
                ) : (
                  <GoLink
                    to={main}
                    variant="primary"
                    onOpen={() => {
                      going.open({ to: main });
                    }}
                  />
                ))}
              {second !== null && (
                <GoLink
                  to={second}
                  variant="secondary"
                  onOpen={() => {
                    going.open({ to: second });
                  }}
                />
              )}
            </div>
          )}
        </div>
        {problem && (
          <Callout tone={problem.tone} title={common(problem.title)} data-testid="home-problem">
            {common(problem.body)}
          </Callout>
        )}
        {home?.setup && <Setup setup={home.setup} session={session} onOpen={going.open} />}
        {parts.includes('setup') && (
          <PartFailed title={text('setupFailed')} rest={fresh} onRetry={retry} />
        )}
        {showsToday && (
          <Section title={text('today')} aside={asOf}>
            {(loading || looking) && <TodaySkeleton tiles={TILES[mainKindOf(session)]} />}
            {offline && home === undefined && device === null && (
              <WaitingNote icon="wifi-slash">{text('noFigures')}</WaitingNote>
            )}
            {failed && home === undefined && (
              <PartFailed title={text('todayFailed')} rest={false} onRetry={retry} />
            )}
            {dayFailed.length > 0 && (
              <PartFailed title={text('todayFailed')} rest={fresh} onRetry={retry} />
            )}
            {shown && blocks && (
              <TodayFigures
                day={shown}
                others={
                  solo
                    ? text('wholeClinic')
                    : here === null
                      ? common('switcherAllBranches')
                      : text('wholeBranch')
                }
                onHours={
                  opensHours(session)
                    ? () => {
                        going.open({ to: '/account/hours' });
                      }
                    : null
                }
              />
            )}
            {money && (
              <Received
                key={here ?? 'all'}
                branchId={here}
                scope={scope}
                offline={offline}
                onReport={
                  opensReport(session)
                    ? () => {
                        going.open(receivedReport(session, solo ? null : here));
                      }
                    : null
                }
              />
            )}
          </Section>
        )}
        <Section title={text('waiting')}>
          {offline ? (
            <WaitingNote icon="wifi-slash">{text('waitingOffline')}</WaitingNote>
          ) : loading ? (
            <WaitingSkeleton />
          ) : home === undefined || parts.includes('waiting') ? (
            <PartFailed title={text('waitingFailed')} rest={fresh} onRetry={retry} />
          ) : (
            <>
              {parts.includes('plan_answers') && (
                <PartFailed title={text('planAnswersFailed')} rest={fresh} onRetry={retry} />
              )}
              <Waiting
                home={home}
                session={session}
                going={going}
                solo={solo}
                spread={all && !support}
                nameOf={nameOf}
              />
            </>
          )}
        </Section>
        {home && (home.branches.length > 0 || parts.includes('branches')) && !solo && (
          <Section
            title={text('branches')}
            aside={has(session, 'owner') ? text('branchesNote') : undefined}
          >
            {parts.includes('branches') ? (
              <PartFailed title={text('branchesFailed')} rest={fresh} onRetry={retry} />
            ) : (
              <Branches
                lines={home.branches}
                onOpen={
                  offline || support
                    ? null
                    : (branchId) => {
                        going.change(branchId);
                      }
                }
              />
            )}
          </Section>
        )}
      </div>
      {asking && (
        <AskBranch
          branches={asked}
          onPick={(branchId) => {
            setAsking(false);
            going.change(branchId, { to: '/queue' });
          }}
          onClose={() => {
            setAsking(false);
          }}
        />
      )}
    </AppFrame>
  );
}

export function HomePage() {
  const session = useSignedIn();
  // The guard let a signed-in member in; the answer is on its way at most.
  // Another person or clinic starts with nothing of the last one, above all its amount.
  return session ? (
    <Home key={`${session.userId} ${session.tenantId ?? ''}`} session={session} />
  ) : null;
}
