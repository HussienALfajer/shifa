// «الدور اليوم» (slice A-05-11; drawing `A05Board`, approved 2026-12-01; spec A-05 criteria 31–37;
// screen contract section «الدور اليوم»): the active branch's day with a card per doctor, the day
// summary (I2), today's search (I3), the screens strip (G12, I9), live from other devices through
// the A-05-05 client (a signal refetches; polling every 15 s while the socket is down), and the
// keys F1–F4 for each card's «التالي» (I7). The accountant and a support session read it without
// actions (G11). Every press goes through `useBoard`; dialogs through `BoardDialog`.
import type { SessionView } from '@shifa/contracts';
import { Button, EmptyState } from '@shifa/ui';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useCallback, useState } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useActiveClinic, useSignedIn } from '../account/data.ts';
import { useWorkingBranch } from '../appointments/branch.ts';
import { useRooms } from '../appointments/data.ts';
import { RatesStrip } from '../billing/rates-strip.tsx';
import { useCardVitals } from '../clinical/vitals/queue-vitals.tsx';
import { isSupport } from '../guard.ts';
import { RepliesCard } from '../messaging/replies/replies-card.tsx';
import { OfflineBanner } from '../offline/banner.tsx';
import type { DeviceState } from '../offline/device.ts';
import { searchLocal } from '../offline/search.ts';
import { placeHere } from '../offline/ticket.ts';
import { useOffline } from '../offline/use-offline.tsx';
import {
  RealtimeProvider,
  useQueueSignals,
  useRefetchOnSignal,
  useShellRealtimeToken,
} from '../realtime/index.ts';
import {
  LocalScreenHost,
  openLocalScreen,
  type ScreenPlace,
  useLocalScreenOpen,
} from '../waiting/local-screen.tsx';
import { BoardCard, type CardActions } from './board-card.tsx';
import { Loading, nameIn, Summary, useClock, useScreensSignal } from './board-parts.tsx';
import { type QueueSearchItem, type TodayRead, todayKey, useQueueToday } from './data.ts';
import { Desk } from './desk.tsx';
import { type Ask, BoardDialog } from './dialogs.tsx';
import { confirmMoments, soundMoments, useMoments } from './heard.ts';
import { MuteDialog, useMute } from './mute.tsx';
import { type Printing, PrintSheet } from './print-sheet.tsx';
import { useHasVoice } from './screen-sound.tsx';
import { ScreensStrip } from './screens-strip.tsx';
import { QueueSearch } from './search.tsx';
import { useQueueText } from './text.ts';
import { useBoardAnswers } from './use-answers.ts';
import { type Board, useBoard } from './use-board.ts';
import { useCalls } from './use-calls.ts';
import { VoiceAlerts } from './voice-alert.tsx';
import { presetOf } from './walk-in/preset.ts';
import { WalkInDrawer } from './walk-in/walk-in-drawer.tsx';
import { useWindowScreen } from './window-voice.ts';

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
                wide={runsBoard(session, branchId)}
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

/** A role here beside the doctor's: a doctor alone is held to their own queue (A-05-02). */
const runsBoard = (session: SessionView, branchId: string) =>
  session.roles.some(
    (r) => r.role !== 'doctor' && (r.branchId === null || r.branchId === branchId),
  );

function BoardBody({
  tenantId,
  branchId,
  manage,
  wide,
  call,
  register,
  device,
  place,
}: {
  tenantId: string;
  branchId: string;
  manage: boolean;
  /** With `manage`, over every doctor's queue: the branch's sound is theirs too (A-10-04). */
  wide: boolean;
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
  const localWindow = useWindowScreen({
    tenantId,
    branchId,
    place,
    read,
    online: today.data,
    offline,
    manage: manage && wide,
  });

  const { next, recall } = useCalls(board, readOnly || ask !== null ? null : (day ?? null));
  // The screens and their sound are the server's to say: offline, as it said last. A call of a day
  // drawn from the device is not judged: its results are not here (A-10-04).
  const said = today.data?.day;
  const sounding = day && {
    ...day,
    screens: said?.screens ?? [],
    voice: said?.voice ?? day.voice,
  };
  const judged = local ? null : today.data;
  useMoments(
    judged ? { now: judged.day.now, receivedAt: judged.receivedAt } : null,
    judged ? [...confirmMoments(judged.day.cards), ...soundMoments(judged.day)] : [],
    () => void today.refetch(),
  );
  const mute = useMute(board, branchId);
  const windowOpen = useLocalScreenOpen(branchId);
  const hasVoice = useHasVoice(
    tenantId,
    branchId,
    sounding?.voice.enabled ?? false,
    offline.online && today.isSuccess,
  );

  if (today.isPending && !local) return <Loading />;
  if (!day || !sounding) {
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
    recall,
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
      {!readOnly && !local && (
        <VoiceAlerts
          day={sounding}
          now={now}
          text={text}
          // Offered to who can also confirm what it said.
          canOpenWindow={manage && wide && !windowOpen}
          isBusy={(queueId) => board.busy.has(queueId)}
          onRecall={recall}
          onOpenWindow={() => {
            openLocalScreen(branchId);
          }}
          onUnmute={manage && wide ? () => void mute.send({ off: true }) : undefined}
          unmuting={mute.busy}
        />
      )}
      <RepliesCard tenantId={tenantId} branchId={branchId} timeZone={day.timeZone} />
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
              sound={local ? null : sounding}
            />
          ))}
        </div>
      )}
      {!readOnly && (
        <LocalScreenHost
          branchId={branchId}
          screen={localWindow.screen}
          voice={localWindow.voice}
        />
      )}
      <ScreensStrip
        day={sounding}
        now={now}
        branchId={branchId}
        board={board}
        readOnly={!manage}
        hasVoice={hasVoice}
        mute={manage && wide ? mute : undefined}
        windowOpen={windowOpen}
        windowSaid={localWindow.said}
        online={offline.online}
      />
      {mute.asking && <MuteDialog mute={mute} branchName={place.branchName} />}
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

export type { Board };
