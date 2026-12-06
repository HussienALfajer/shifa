// «الدور اليوم» (slice A-05-11; drawing `A05Board`, approved 2026-12-01; spec A-05 criteria 31–37;
// screen contract section «الدور اليوم»): the active branch's day with a card per doctor, the day
// summary (I2), today's search (I3), the screens strip (G12, I9), live from other devices through
// the A-05-05 client (a signal refetches; polling every 15 s while the socket is down), and the
// keys F1–F4 for each card's «التالي» (I7). The accountant and a support session read it without
// actions (G11). Every press goes through `useBoard`; dialogs through `BoardDialog`.
import { Button, EmptyState, Skeleton, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useActiveClinic, useSignedIn } from '../account/data.ts';
import { useWorkingBranch } from '../appointments/branch.ts';
import { useRooms } from '../appointments/data.ts';
import { isSupport } from '../guard.ts';
import { useDevice } from '../offline/device.ts';
import { DeviceDialog } from '../offline/device-dialog.tsx';
import {
  RealtimeProvider,
  useQueueSignals,
  useRefetchOnSignal,
  useShellRealtimeToken,
} from '../realtime/index.ts';
import type { SessionView } from '../session.ts';
import { LocalScreenHost, type ScreenPlace, screenFromToday } from '../waiting/local-screen.tsx';
import { BoardCard, type CardActions } from './board-card.tsx';
import {
  type QueueCard,
  type QueueSearchItem,
  type TodayRead,
  todayKey,
  useQueueToday,
} from './data.ts';
import { type Ask, BoardDialog } from './dialogs.tsx';
import { type Printing, PrintSheet } from './print-sheet.tsx';
import { ScreensStrip } from './screens-strip.tsx';
import { QueueSearch } from './search.tsx';
import { useQueueText } from './text.ts';
import { useBoardAnswers } from './use-answers.ts';
import { type Board, useBoard } from './use-board.ts';
import { isEnded } from './view.ts';
import { WalkInDrawer } from './walk-in/walk-in-drawer.tsx';

const KEYS = ['F1', 'F2', 'F3', 'F4'] as const;
/** `?walkIn=any`: opened from the board, no doctor chosen yet. */
const ANY_DOCTOR = 'any';
const TICK_MS = 30_000;

export function QueueBoardPage() {
  const text = useQueueText();
  const session = useSignedIn();
  const branchId = useWorkingBranch();
  const fetchToken = useShellRealtimeToken();
  const clinic = useActiveClinic(session);
  const place: ScreenPlace = {
    clinicName: clinic?.name ?? '',
    branchName: clinic?.branches.find((b) => b.id === branchId)?.name ?? '',
  };
  return (
    <AppFrame current="queue" title={text('boardTitle')} description={text('boardDescription')}>
      {session && branchId !== null ? (
        <RealtimeProvider key={branchId} fetchToken={fetchToken}>
          <BoardBody
            tenantId={session.tenantId ?? ''}
            branchId={branchId}
            manage={session.permissions.includes('queue.manage') && !isSupport(session)}
            call={session.permissions.includes('queue.call') && !isSupport(session)}
            register={session.permissions.includes('patients.manage') && !isSupport(session)}
            desk={isReceptionDesk(session)}
            sessionId={session.sessionId}
            place={place}
          />
        </RealtimeProvider>
      ) : (
        <Loading />
      )}
    </AppFrame>
  );
}

function Loading() {
  const text = useQueueText();
  return (
    <div data-testid="queue-loading" className="grid gap-4 md:grid-cols-2">
      {[0, 1].map((card) => (
        <SkeletonGroup
          key={card}
          label={text('loading')}
          className="rounded-surface border border-border-default bg-bg-surface p-4"
        >
          <Skeleton shape="circle" className="size-10" />
          <SkeletonText lines={8} />
        </SkeletonGroup>
      ))}
    </div>
  );
}

/** The server's clock moved on by the time since the answer, ticking every 30 s. */
function useClock(read: TodayRead | undefined): number {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setTick((t) => t + 1);
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return read ? Date.parse(read.day.now) + (Date.now() - read.receivedAt) : Date.now();
}

/** The strip's screens change without a queue signal (added, paired, renamed, revoked). */
function useScreensSignal(tenantId: string, branchId: string) {
  const queryClient = useQueryClient();
  useQueueSignals((signal) => {
    if (signal.kind === 'screens') {
      void queryClient.invalidateQueries({ queryKey: todayKey(tenantId, branchId) });
    }
  });
}

/**
 * A reception desk writes from a registered device (OD-180): a member with `queue.manage` or
 * `queue.offline`, not a doctor on their own queue (their only role), never a support session.
 */
function isReceptionDesk(session: SessionView): boolean {
  if (isSupport(session)) return false;
  const keys = session.permissions;
  if (!keys.includes('queue.manage') && !keys.includes('queue.offline')) return false;
  const roles = session.roles.filter((r) => r.tenantId === session.tenantId);
  return !roles.every((r) => r.role === 'doctor');
}

function BoardBody({
  tenantId,
  branchId,
  manage,
  call,
  register,
  desk,
  sessionId,
  place,
}: {
  tenantId: string;
  branchId: string;
  manage: boolean;
  call: boolean;
  /** «تسجيل سريع» inside «مراجع بدون موعد» (`patients.manage`). */
  register: boolean;
  /** A reception desk: its writes need a registered device (OD-180). */
  desk: boolean;
  sessionId: string;
  /** The names on the tier-1 window's top line. */
  place: ScreenPlace;
}) {
  const text = useQueueText();
  const navigate = useNavigate();
  // «مراجع بدون موعد» is open while the URL says so: `any`, or the card's doctor (an id only).
  const search: { walkIn?: unknown } = useSearch({ strict: false });
  const walkIn = typeof search.walkIn === 'string' ? search.walkIn : null;
  const openWalkIn = (doctor: string) => {
    void navigate({ to: '.', search: { walkIn: doctor } });
  };
  const today = useQueueToday(tenantId, branchId);
  const read = today.data;
  const versionOf = useCallback(
    (queueId: string) => read?.day.cards.find((c) => c.queueId === queueId)?.version,
    [read],
  );
  useRefetchOnSignal(todayKey(tenantId, branchId), { versionOf });
  useScreensSignal(tenantId, branchId);
  const device = useDevice(tenantId, sessionId, desk, true);
  const board = useBoard(tenantId, branchId, {
    deviceRequired: () => {
      device.ask('required');
    },
  });
  const rooms = useRooms(tenantId, branchId, manage);
  const now = useClock(read);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [printing, setPrinting] = useState<Printing | null>(null);
  const readOnly = !manage && !call;
  const day = read?.day;
  const answers = useBoardAnswers(board, ask, setAsk, setPrinting, day?.timeZone ?? 'UTC');
  // The tier-1 window on this PC draws the day the board holds (numbers and labels only).
  const { clinicName, branchName } = place;
  const screen = useMemo(
    () => (read ? screenFromToday(read.day, { clinicName, branchName }, read.receivedAt) : null),
    [read, clinicName, branchName],
  );

  const next = useCallback(
    (card: QueueCard) => {
      void board
        .run(card.queueId, () => board.writes.next(card.queueId, card.version))
        .then((answer) => {
          if (!answer) return;
          if (answer.call) board.announce(card.queueId, answer.call);
          else if (answer.done?.ticketNumber) {
            board.toast.show({ title: text('finished', { number: answer.done.ticketNumber }) });
          }
        });
    },
    [board, text],
  );

  // F1–F4: «التالي» of each card in order, never while a dialog is open or with read only.
  useEffect(() => {
    if (readOnly || !day) return;
    const onKey = (event: KeyboardEvent) => {
      // A held key repeats: only the first press calls (each repeat would call the next patient).
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      const index = KEYS.indexOf(event.key as (typeof KEYS)[number]);
      if (index < 0 || ask !== null) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      const card = day.cards[index];
      if (!card || isEnded(card) || (card.inRoom === null && card.waiting.length === 0)) return;
      if (board.busy.has(card.queueId)) return;
      event.preventDefault();
      next(card);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [readOnly, day, ask, board.busy, next]);

  if (today.isPending) return <Loading />;
  if (!day) {
    return (
      <EmptyState
        icon="warning"
        title={text('loadFailed')}
        description={text('loadFailedBody')}
        headingLevel={2}
        actions={
          <Button variant="secondary" onClick={() => void today.refetch()}>
            {text('retry')}
          </Button>
        }
      />
    );
  }

  const clock = { timeZone: day.timeZone, now };
  const actions: CardActions = {
    next,
    arrive: (card, id) => {
      answers.arrive(card.queueId, id, nameIn(card, id));
    },
    reprint: answers.reprint,
    ask: setAsk,
    walkIn: openWalkIn,
    printList: answers.printList,
  };
  const cardOf = (item: QueueSearchItem) =>
    day.cards.find((c) => c.doctor.memberId === item.doctor.memberId);
  const roomOptions = (rooms.data ?? []).map((r) => ({ value: r.id, label: r.name }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Summary day={day} />
        {manage && (
          <Button
            variant="secondary"
            startIcon="plus"
            className="ms-auto"
            onClick={() => {
              openWalkIn(ANY_DOCTOR);
            }}
          >
            {text('walkIn')}
          </Button>
        )}
      </div>
      {manage && (
        <QueueSearch
          branchId={branchId}
          writes={board.writes}
          onArrive={(item: QueueSearchItem) => {
            answers.arrive(
              cardOf(item)?.queueId ?? '',
              item.appointmentId,
              item.patient.displayName,
            );
          }}
          isBusy={(item) => board.busy.has(cardOf(item)?.queueId ?? '')}
        />
      )}
      {day.cards.length === 0 ? (
        <EmptyState
          art="jasmine"
          title={text('noShifts')}
          description={text('noShiftsBody')}
          headingLevel={2}
          actions={<Link to="/settings/scheduling/exceptions">{text('toExceptions')}</Link>}
        />
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {day.cards.map((card, index) => (
            <BoardCard
              key={card.queueId}
              card={card}
              index={index}
              clock={clock}
              board={board}
              readOnly={readOnly}
              rooms={roomOptions}
              actions={actions}
            />
          ))}
        </div>
      )}
      {!readOnly && <LocalScreenHost branchId={branchId} screen={screen} />}
      <ScreensStrip
        screens={day.screens}
        timeZone={day.timeZone}
        branchId={branchId}
        board={board}
        readOnly={!manage}
      />
      <BoardDialog
        ask={ask}
        answers={answers}
        onClose={() => {
          setAsk(null);
        }}
      />
      {printing && <PrintSheet printing={printing} />}
      <DeviceDialog device={device} tenantId={tenantId} />
      {manage && walkIn !== null && (
        <WalkInDrawer
          tenantId={tenantId}
          branchId={branchId}
          timeZone={day.timeZone}
          doctorId={walkIn === ANY_DOCTOR ? null : walkIn}
          canRegister={register}
          onClose={() => {
            void navigate({ to: '.', search: {} });
          }}
        />
      )}
    </div>
  );
}

function nameIn(card: QueueCard, id: string): string {
  return (
    [...card.notArrived, ...card.exits, ...card.waiting].find((e) => e.appointmentId === id)
      ?.patient.displayName ?? ''
  );
}

function Summary({ day }: { day: TodayRead['day'] }) {
  const text = useQueueText();
  const s = day.summary;
  return (
    <p data-testid="queue-summary" className="m-0 flex flex-wrap gap-x-3 text-data text-text-muted">
      <span>
        {text('summaryCounts', {
          waiting: s.waiting,
          inRoom: s.inRoom,
          done: s.done,
          noShow: s.noShow,
        })}
      </span>
      <span aria-hidden="true">·</span>
      <span>
        {s.avgWaitMinutes === null
          ? text('summaryAvgNone')
          : text('summaryAvg', { minutes: s.avgWaitMinutes })}
      </span>
    </p>
  );
}

export type { Board };
