// «دوري» (slice A-05-15; drawing `A05MyQueue`, phone and tablet, approved 2026-12-01; spec A-05
// criteria 10, 34, 43; screen contract section «دوري»): the doctor calls their own queue from a
// phone or tablet. GET /queue/mine names the card of the doctor's current occurrence (the server
// keeps it to their own). «التالي» names the number it calls, with «تراجع» for 8 s (I8), and asks
// once when the patient entered under a minute ago (I20); «أعِده للانتظار» asks once (G14); the
// doctor records or clears their own delay, and who recorded it shows (G15); a press at the same
// moment as reception names the other device (G5). It needs a connection and says so, its
// buttons off while reception can still call (G13); the screen stays awake while open (I21).
// Live from the branch's channel (A-05-05) with polling every 15 s as the board.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  EmptyState,
  Skeleton,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useSearch } from '@tanstack/react-router';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { wallClock } from '../../appointments/time.ts';
import {
  RealtimeProvider,
  useRefetchOnSignal,
  useShellRealtimeToken,
} from '../../realtime/index.ts';
import type { QueueCard } from '../data.ts';
import { type Ask, BoardDialog } from '../dialogs.tsx';
import { useQueueText } from '../text.ts';
import { useBoardAnswers } from '../use-answers.ts';
import { useBoard } from '../use-board.ts';
import { type MineRead, mineKey, mineStore, useQueueMine } from './mine-data.ts';
import { ActionBar, NextList, NowPanel } from './mine-parts.tsx';
import { useMyQueueText } from './text.ts';
import { useWakeLock } from './wake-lock.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** A press this soon after the patient entered is asked once (I20). */
const QUICK_MS = 60_000;
const TICK_MS = 30_000;

/** The server's clock moved on by the time since the answer, ticking every 30 s. */
function useClock(read: MineRead | undefined): number {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setTick((t) => t + 1);
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return read ? Date.parse(read.mine.now) + (Date.now() - read.receivedAt) : Date.now();
}

export function MyQueuePage() {
  const text = useMyQueueText();
  const session = useSignedIn();
  const search: { branchId?: unknown } = useSearch({ strict: false });
  const branchId =
    typeof search.branchId === 'string' && UUID.test(search.branchId) ? search.branchId : null;
  const tenantId = session?.tenantId ?? '';
  const fetchToken = useShellRealtimeToken();
  useWakeLock();
  return (
    <AppFrame current="myQueue" title="" description="">
      {session ? (
        <RealtimeProvider
          key={branchId ?? 'active'}
          fetchToken={fetchToken}
          off={session.branchId === null}
        >
          <MyQueueBody tenantId={tenantId} branchId={branchId} />
        </RealtimeProvider>
      ) : (
        <h1 className="m-0 text-heading-md leading-heading font-semibold">{text('title')}</h1>
      )}
    </AppFrame>
  );
}

function Loading() {
  const text = useMyQueueText();
  return (
    <SkeletonGroup
      label={text('loading')}
      className="rounded-surface border border-border-default bg-bg-surface p-4"
    >
      <Skeleton shape="circle" className="size-10" />
      <SkeletonText lines={6} />
    </SkeletonGroup>
  );
}

interface Quick {
  card: QueueCard;
  seconds: number;
}

function MyQueueBody({ tenantId, branchId }: { tenantId: string; branchId: string | null }) {
  const text = useMyQueueText();
  const words = useQueueText();
  const queryClient = useQueryClient();
  const key = useMemo(() => mineKey(tenantId, branchId), [tenantId, branchId]);
  const store = useMemo(() => mineStore(queryClient, key), [queryClient, key]);
  const read = useQueueMine(tenantId, branchId);
  const card = read.data?.mine.card ?? null;
  useRefetchOnSignal(key, {
    versionOf: (queueId) => (card?.queueId === queueId ? card.version : undefined),
  });
  // The board's writes, refusals and dialogs, drawing into this read.
  const board = useBoard(tenantId, card ? card.queueId : '', store);
  const online = useOnline();
  const now = useClock(read.data);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [quick, setQuick] = useState<Quick | null>(null);
  const zone = read.data?.mine.timeZone ?? 'UTC';
  const answers = useBoardAnswers(
    board,
    ask,
    setAsk,
    () => undefined,
    zone,
    (queueId) => (card?.queueId === queueId ? card : undefined),
  );

  const head = (sub: string, delay?: ReactNode) => (
    <div className="flex flex-wrap items-start gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h1 className="m-0 text-heading-md leading-heading font-semibold">{text('title')}</h1>
        <p className="m-0 text-data leading-body text-text-muted">{sub}</p>
      </div>
      {delay}
    </div>
  );

  if (read.isPending)
    return (
      <>
        {head(text('description'))}
        <Loading />
      </>
    );
  if (!read.data) {
    return (
      <div data-testid="my-queue" className="flex flex-col gap-4">
        {head(text('description'))}
        <EmptyState
          icon="warning"
          title={text('loadFailed')}
          description={text('loadFailedBody')}
          headingLevel={2}
          actions={
            <Button variant="primary" onClick={() => void read.refetch()}>
              {words('retry')}
            </Button>
          }
        />
      </div>
    );
  }
  const { mine } = read.data;
  const toAppointments = (
    <Link to="/appointments" className={buttonLinkClass('secondary')}>
      {text('toAppointments')}
    </Link>
  );

  if (!card) {
    const next = mine.nextOccurrence;
    return (
      <div data-testid="my-queue" className="flex flex-col gap-4">
        {head(text('description'))}
        <EmptyState
          art="jasmine"
          title={next ? text('noShiftTitle') : text('noShiftToday')}
          description={
            next
              ? text('noShiftNext', {
                  start: wallClock(next.start, zone),
                  end: wallClock(next.end, zone),
                  count: next.bookedCount,
                })
              : text('noShiftTodayBody')
          }
          headingLevel={2}
          actions={toAppointments}
        />
      </div>
    );
  }

  const shift = `${wallClock(card.occurrence.start, zone)}–${wallClock(card.occurrence.end, zone)}`;
  const sub = card.room
    ? text('sub', { shift, room: card.room.name, now: wallClock(now, zone) })
    : text('subNoRoom', { shift, now: wallClock(now, zone) });

  if (card.state === 'ended') {
    const later = mine.nextOccurrence;
    return (
      <div data-testid="my-queue" className="flex flex-col gap-4">
        {head(sub)}
        <EmptyState
          art="star"
          title={text('endedTitle', { shift })}
          description={`${text('endedBody', {
            done: card.counts.done,
            noShow: card.counts.noShow,
            time: wallClock(card.autoNoShowAt, zone),
          })}${later ? ` ${text('endedNext', { time: wallClock(later.start, zone) })}` : ''}`}
          headingLevel={2}
          actions={toAppointments}
        />
      </div>
    );
  }

  const busy = board.busy.has(card.queueId);
  const delay = card.delay;
  const openDelay = () => {
    setAsk({
      kind: 'delay',
      queueId: card.queueId,
      doctor: card.doctor.name,
      hasDelay: delay !== null,
    });
  };
  const delayButton = (
    <Button variant="secondary" size="sm" startIcon="clock" disabled={!online} onClick={openDelay}>
      {delay === null
        ? text('delay')
        : delay.started
          ? words('delayStarted')
          : words('delayMinutes', { minutes: delay.minutes ?? 0 })}
    </Button>
  );
  const callNext = (target: QueueCard) => {
    void board
      .run(target.queueId, () => board.writes.next(target.queueId, target.version))
      .then((answer) => {
        if (!answer) return;
        if (answer.call) board.announce(target.queueId, answer.call);
        else if (answer.done?.ticketNumber) {
          board.toast.show({ title: words('finished', { number: answer.done.ticketNumber }) });
        }
      });
  };
  const onNext = () => {
    const since = card.inRoom?.inRoomSince;
    // The server's clock at the press (the page renders only every 30 s).
    const pressed = Date.parse(mine.now) + (Date.now() - read.data.receivedAt);
    const elapsed = since ? pressed - Date.parse(since) : Number.POSITIVE_INFINITY;
    if (elapsed < QUICK_MS) setQuick({ card, seconds: Math.max(0, Math.round(elapsed / 1000)) });
    else callNext(card);
  };
  const notice = board.notices[card.queueId];

  return (
    <div data-testid="my-queue" className="flex flex-col gap-4">
      {head(sub, delayButton)}
      {!online && (
        <Callout
          data-testid="my-queue-offline"
          tone="warning"
          icon="wifi-slash"
          title={text('offlineTitle')}
        >
          {text('offlineBody')}
        </Callout>
      )}
      {notice !== undefined && <Callout tone="info">{notice}</Callout>}
      {delay !== null && (
        <Callout
          data-testid="my-queue-delay"
          tone="warning"
          icon="clock"
          title={`${delay.started ? words('delayStarted') : words('delayMinutes', { minutes: delay.minutes ?? 0 })} · ${
            delay.recordedByName
              ? words('delayBy', {
                  name: delay.recordedByName,
                  time: wallClock(delay.recordedAt, zone),
                })
              : words('delayAt', { time: wallClock(delay.recordedAt, zone) })
          }`}
        >
          {text('delayBody')}
        </Callout>
      )}
      <div className="grid items-start gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <NowPanel entry={card.inRoom} timeZone={zone} now={now} />
          <ActionBar
            card={card}
            busy={busy}
            offline={!online}
            onNext={onNext}
            onRecall={() => {
              void board
                .run(card.queueId, () => board.writes.recall(card.queueId))
                .then((answer) => {
                  if (answer)
                    board.toast.show({
                      title: words('recalledToast', { number: answer.call.ticketNumber }),
                    });
                });
            }}
            onBack={() => {
              if (card.inRoom) {
                setAsk({
                  kind: 'back',
                  queueId: card.queueId,
                  id: card.inRoom.appointmentId,
                  name: card.inRoom.patient.displayName,
                });
              }
            }}
          />
        </div>
        <NextList card={card} timeZone={zone} />
      </div>
      <BoardDialog
        ask={ask}
        answers={answers}
        onClose={() => {
          setAsk(null);
        }}
      />
      {quick && (
        <QuickAsk
          quick={quick}
          onClose={() => {
            setQuick(null);
          }}
          onConfirm={() => {
            setQuick(null);
            // The card held now: a live update while the question was open moved its version.
            callNext(queryClient.getQueryData<MineRead>(key)?.mine.card ?? quick.card);
          }}
        />
      )}
    </div>
  );
}

/** «إنهاء زيارة الرقم 12 بعد 40 ثانية؟» (I20). */
function QuickAsk({
  quick,
  onClose,
  onConfirm,
}: {
  quick: Quick;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const text = useMyQueueText();
  const { card, seconds } = quick;
  const inRoom = card.inRoom;
  const first = card.waiting[0];
  const next = first ? text('next', { number: first.ticketNumber ?? '—' }) : text('finish');
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent
        tone="info"
        title={text('quickTitle', { number: inRoom?.ticketNumber ?? '—', seconds })}
        description={
          first
            ? text('quickBody', {
                name: inRoom?.patient.displayName ?? '',
                number: first.ticketNumber ?? '—',
              })
            : text('quickBodyFinish', { name: inRoom?.patient.displayName ?? '' })
        }
      >
        <AlertDialogCancel>{text('quickBack')}</AlertDialogCancel>
        <AlertDialogAction onAction={onConfirm}>{next}</AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}
