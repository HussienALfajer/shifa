// «الدور اليوم» (slice A-05-11; drawing `A05Board`, approved 2026-12-01; spec A-05 criteria 31–37;
// screen contract section «الدور اليوم»): the active branch's day with a card per doctor, the day
// summary (I2), today's search (I3), the screens strip (G12, I9), live from other devices through
// the A-05-05 client (a signal refetches; polling every 15 s while the socket is down), and the
// keys F1–F4 for each card's «التالي» (I7). The accountant and a support session read it without
// actions (G11). Every press goes through `useBoard`; dialogs through `BoardDialog`.
import { Button, EmptyState } from '@shifa/ui';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useActiveClinic, useSignedIn } from '../account/data.ts';
import type { BookPatient } from '../appointments/book/book-appointment.tsx';
import { useWorkingBranch } from '../appointments/branch.ts';
import { useRooms } from '../appointments/data.ts';
import { RatesStrip } from '../billing/rates-strip.tsx';
import { useCardVitals } from '../clinical/vitals/queue-vitals.tsx';
import { isSupport } from '../guard.ts';
import { OfflineBanner } from '../offline/banner.tsx';
import type { DeviceState } from '../offline/device.ts';
import type { LocalDay } from '../offline/local-day.ts';
import { searchLocal } from '../offline/search.ts';
import { placeHere } from '../offline/ticket.ts';
import { useOffline } from '../offline/use-offline.tsx';
import {
  RealtimeProvider,
  useQueueSignals,
  useRefetchOnSignal,
  useShellRealtimeToken,
} from '../realtime/index.ts';
import { LocalScreenHost, type ScreenPlace, screenFromToday } from '../waiting/local-screen.tsx';
import { BoardCard, type CardActions } from './board-card.tsx';
import { Loading, nameIn, Summary, useClock, useScreensSignal } from './board-parts.tsx';
import {
  type QueueCard,
  type QueueSearchItem,
  type TodayRead,
  todayKey,
  useQueueToday,
} from './data.ts';
import { Desk } from './desk.tsx';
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
        <RealtimeProvider key={branchId} fetchToken={fetchToken} off={session.branchId === null}>
          <Desk session={session} branchId={branchId} askAtOnce>
            {(device) => (
              <BoardBody
                tenantId={session.tenantId ?? ''}
                branchId={branchId}
                manage={session.permissions.includes('queue.manage') && !isSupport(session)}
                call={session.permissions.includes('queue.call') && !isSupport(session)}
                register={session.permissions.includes('patients.manage') && !isSupport(session)}
                device={device}
                place={place}
              />
            )}
          </Desk>
        </RealtimeProvider>
      ) : (
        <Loading />
      )}
    </AppFrame>
  );
}

function BoardBody({
  tenantId,
  branchId,
  manage,
  call,
  register,
  device,
  place,
}: {
  tenantId: string;
  branchId: string;
  manage: boolean;
  call: boolean;
  /** «تسجيل سريع» inside «مراجع بدون موعد» (`patients.manage`). */
  register: boolean;
  /** This browser's reception device (OD-180): asked for when a write needs it. */
  device: DeviceState;
  /** The names on the tier-1 window's top line. */
  place: ScreenPlace;
}) {
  const text = useQueueText();
  const navigate = useNavigate();
  // «مراجع بدون موعد» is open while the URL says so: `any`, or the card's doctor (an id only).
  const search: { walkIn?: unknown; patient?: unknown } = useSearch({ strict: false });
  const walkIn = typeof search.walkIn === 'string' ? search.walkIn : null;
  // «مراجع بدون موعد» from «بعد المزامنة» names the chart (an id only; A-05-16).
  const presetId = typeof search.patient === 'string' ? search.patient : null;
  const openWalkIn = (doctor: string) => {
    void navigate({ to: '.', search: { walkIn: doctor } });
  };
  const today = useQueueToday(tenantId, branchId);
  // Offline, behind a pending outbox, or with no answer: the day the device holds (A-05-13).
  const offline = useOffline();
  const local =
    offline.local && (!offline.online || offline.outbox.length > 0 || today.isError)
      ? offline.local
      : null;
  const read: TodayRead | undefined = local
    ? { day: local.day, receivedAt: local.receivedAt }
    : today.data;
  const versionOf = useCallback(
    (queueId: string) => read?.day.cards.find((c) => c.queueId === queueId)?.version,
    [read],
  );
  useRefetchOnSignal(todayKey(tenantId, branchId), { versionOf });
  useScreensSignal(tenantId, branchId);
  useQueueSignals(() => {
    offline.sync();
  });
  const board = useBoard(tenantId, branchId, undefined, {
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
  const vitals = useCardVitals({
    tenantId,
    timeZone: day?.timeZone ?? 'UTC',
    now,
    queryKey: todayKey(tenantId, branchId),
  });
  const cardOf = (queueId: string) => day?.cards.find((c) => c.queueId === queueId);
  const answers = useBoardAnswers(
    board,
    ask,
    setAsk,
    setPrinting,
    day?.timeZone ?? 'UTC',
    cardOf,
    placeHere(place),
  );
  const marks = local
    ? { pending: local.pending, tickets: local.provisionalTickets, files: local.provisionalFiles }
    : undefined;
  // The tier-1 window on this PC draws the day the board holds (numbers and labels only).
  const { clinicName, branchName } = place;
  const screen = useMemo(
    () => (read ? screenFromToday(read.day, { clinicName, branchName }, read.receivedAt) : null),
    [read, clinicName, branchName],
  );

  const next = useCallback(
    (card: QueueCard) => {
      void board
        .write(
          card.queueId,
          (env) => board.writes.next(card.queueId, card.version, env),
          board.twins?.next(card) ?? null,
          (view) => {
            board.toast.show({
              title: view.number
                ? text('calledOffline', { number: view.number })
                : text('nobodyWaitingOffline'),
            });
          },
        )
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

  if (today.isPending && !local) return <Loading />;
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
    vitals: vitals.take,
  };
  const cardOfItem = (item: QueueSearchItem) =>
    day.cards.find((c) => c.doctor.memberId === item.doctor.memberId);
  // Offline the search reads the device's store; the text never leaves it.
  const searcher = local
    ? { search: (_branch: string, words: string) => Promise.resolve(searchLocal(local, words)) }
    : board.writes;
  const roomOptions = (rooms.data ?? []).map((r) => ({ value: r.id, label: r.name }));

  return (
    <div className="flex flex-col gap-4">
      <OfflineBanner />
      <RatesStrip tenantId={tenantId} branchId={branchId} branchName={place.branchName} />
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
          writes={searcher}
          onArrive={(item: QueueSearchItem) => {
            answers.arrive(
              cardOfItem(item)?.queueId ?? '',
              item.appointmentId,
              item.patient.displayName,
            );
          }}
          isBusy={(item) => board.busy.has(cardOfItem(item)?.queueId ?? '')}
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
        <div className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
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
              marks={marks}
            />
          ))}
        </div>
      )}
      {!readOnly && <LocalScreenHost branchId={branchId} screen={screen} />}
      {offline.online ? (
        <ScreensStrip
          screens={day.screens}
          timeZone={day.timeZone}
          branchId={branchId}
          board={board}
          readOnly={!manage}
        />
      ) : (
        <p data-testid="screens-offline" className="m-0 text-data text-text-muted">
          {text('screensTitle')} · {text('screensOffline')}
        </p>
      )}
      <BoardDialog
        ask={ask}
        answers={answers}
        onClose={() => {
          setAsk(null);
        }}
      />
      {vitals.dialog}
      {printing && <PrintSheet printing={printing} />}
      {manage && walkIn !== null && (
        <WalkInDrawer
          tenantId={tenantId}
          branchId={branchId}
          timeZone={day.timeZone}
          doctorId={walkIn === ANY_DOCTOR ? null : walkIn}
          canRegister={register}
          local={local}
          place={placeHere(place)}
          preset={presetId ? presetOf(presetId, offline.local, day) : null}
          onClose={() => {
            void navigate({ to: '.', search: {} });
          }}
        />
      )}
    </div>
  );
}

/** A chart of today as the walk-in's patient (the device's store, else the day's cards). */
function presetOf(id: string, local: LocalDay | null, day: TodayRead['day']): BookPatient | null {
  const kept = local?.patients.get(id);
  if (kept) {
    return {
      id,
      displayName: kept.displayName,
      fileNumber: kept.fileNumber,
      noShowCount: kept.noShowCount,
    };
  }
  for (const card of day.cards) {
    for (const e of [card.inRoom, ...card.waiting, ...card.notArrived, ...card.exits]) {
      if (e?.patient.id === id) {
        const p = e.patient;
        return {
          id,
          displayName: p.displayName,
          fileNumber: p.fileNumber,
          noShowCount: p.noShowCount,
        };
      }
    }
  }
  return null;
}

export type { Board };
