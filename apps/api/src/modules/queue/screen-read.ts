// The waiting-room screen's read (spec A-05 criteria 17, 45; slice A-05-06; contract row «شاشة
// الانتظار» Numbers): built from the branch's board of today, as reception sees it, then cut down
// to numbers and labels. Per doctor (`showBy: doctor`, labelled with the doctor) or room (labelled
// with the room, showing the doctor whose room it is today): the state, the number in the room,
// the next three, the waiting count and the delay; the last five calls; the soonest start while
// no column is live; what it needs to say the calls (A-10-03). The doctor's name only when the branch's label is `doctor_and_room`. Nothing
// of a patient, and no appointment id, ever leaves this file (the leak test reads the answer).
import {
  type QueueCard,
  type QueueTicketLabel,
  SCREEN_RULES,
  type ScreenCall,
  type ScreenColumn,
  type ScreenState,
} from '@shifa/contracts';
import { branch, type Tx, tenant } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { appDay } from '../clinical/index.ts';
import type { CheckInCodes } from '../identity/index.ts';
import { roomRefs } from '../scheduling/index.ts';
import { branchValues, QUEUE_TICKET_LABEL_KEY } from '../settings/index.ts';
import { buildBoard } from './board.ts';
import { type Day, loadDay } from './day.ts';
import { type ScreenRow, screenCalls } from './screens-store.ts';
import { resultsOf } from './voice-heard.ts';
import { phraseOf, screenVoiceOf } from './voice-state.ts';

const ALL = { reach: 'all' as const, me: null, visible: null };

function columnOf(
  card: QueueCard | undefined,
  label: string,
  doctorName: string | null,
): ScreenColumn {
  if (!card) {
    return {
      label,
      doctorName: null,
      state: 'ended',
      startsAt: null,
      nowNumber: null,
      next: [],
      delayMinutes: null,
      waitingCount: 0,
    };
  }
  return {
    label,
    doctorName,
    state: card.state,
    startsAt: card.state === 'before' ? card.occurrence.start : null,
    nowNumber: card.inRoom?.ticketNumber ?? null,
    next: card.waiting
      .flatMap((e) => (e.ticketNumber === null ? [] : [e.ticketNumber]))
      .slice(0, SCREEN_RULES.nextNumbers),
    delayMinutes: card.delay ? (card.delay.started ? 0 : (card.delay.minutes ?? 0)) : null,
    waitingCount: card.counts.waiting,
  };
}

/** The card in a room today: a live one first, else the first that names it. */
function cardInRoom(cards: readonly QueueCard[], roomId: string): QueueCard | undefined {
  const there = cards.filter((c) => c.room?.id === roomId);
  return there.find((c) => c.state === 'live') ?? there[0];
}

export async function readScreen(
  tx: Tx,
  tenantId: string,
  row: ScreenRow,
  now: Date,
  codes: CheckInCodes,
): Promise<ScreenState> {
  const day = await loadDay(tx, tenantId, row.branchId, ALL, now);
  const board = await buildBoard(tx, day);
  const { values } = await branchValues(tx, tenantId, row.branchId, [QUEUE_TICKET_LABEL_KEY]);
  const named = (values.get(QUEUE_TICKET_LABEL_KEY) as QueueTicketLabel) === 'doctor_and_room';
  const [place] = await tx
    .select({ clinic: tenant.name, branch: branch.name })
    .from(branch)
    .innerJoin(tenant, eq(tenant.id, branch.tenantId))
    .where(eq(branch.id, row.branchId));
  const doctors = new Map(day.doctors.map((d) => [d.memberId, d.name]));

  let columns: ScreenColumn[];
  if (row.showBy === 'doctor') {
    columns = row.memberIds.flatMap((id) => {
      const name = doctors.get(id);
      // A member who is no longer a doctor of the branch leaves the screen.
      if (name === undefined) return [];
      const card = board.shown.find((c) => c.doctor.memberId === id);
      return [columnOf(card, name, named ? name : null)];
    });
  } else {
    const rooms = await roomNames(tx, row.roomIds);
    columns = row.roomIds.flatMap((id) => {
      const name = rooms.get(id);
      if (name === undefined) return [];
      const card = cardInRoom(board.shown, id);
      return [columnOf(card, name, named && card ? card.doctor.name : null)];
    });
  }

  const calls = await screenCalls(tx, row, now, SCREEN_RULES.lastCalls);
  const results = await resultsOf(
    tx,
    calls.map((c) => c.id),
  );
  const lastCalls: ScreenCall[] = calls.map((c) => ({
    callId: c.id,
    ticketNumber: c.ticketNumber,
    label: c.roomName ?? c.doctorName,
    at: new Date(c.at).toISOString(),
    recall: c.kind === 'recall',
    phraseKey: phraseOf(board.voice, c.roomId),
    undone: c.undoneAt !== null,
    reported: c.voice === 'late' || (results.get(c.id) ?? []).some((r) => r.screenId === row.id),
  }));

  // A doctor calling before the shift's start (G6) is working: no «لا دوام الآن» then.
  const live = columns.some((c) => c.state === 'live' || c.nowNumber !== null);
  // Every later occurrence of today of the doctors shown counts, not only the shown card's: in
  // the hour after a first shift ends the card still shows it (review 12).
  const shownDoctors = new Map<string, string>(
    row.showBy === 'doctor'
      ? row.memberIds.flatMap((id) => {
          const name = doctors.get(id);
          return name === undefined ? [] : [[id, name] as const];
        })
      : board.shown.flatMap((c) =>
          c.room && row.roomIds.includes(c.room.id)
            ? [[c.doctor.memberId, c.room.name] as const]
            : [],
        ),
  );
  const later = [...shownDoctors].flatMap(([memberId, label]) =>
    (day.occurrences.get(memberId) ?? [])
      .filter((o) => o.start.getTime() > now.getTime())
      .map((o) => ({ startsAt: o.start.toISOString(), label })),
  );
  const soonest = live
    ? undefined
    : [
        ...columns.flatMap((c) =>
          c.state === 'before' && c.startsAt !== null
            ? [{ startsAt: c.startsAt, label: c.label }]
            : [],
        ),
        ...later,
      ].sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];

  return {
    clinicName: place?.clinic ?? '',
    branchName: place?.branch ?? '',
    timeZone: day.zone,
    now: now.toISOString(),
    columns,
    lastCalls,
    nextShift: soonest ? { startsAt: soonest.startsAt, label: soonest.label } : null,
    voice: screenVoiceOf(board.voice, row.id),
    checkIn: await checkInOf(tx, day, codes),
  };
}

/** The code of the day, while the clinic takes self check-in (A-11b-04). */
async function checkInOf(
  tx: Tx,
  { tenantId, branchId, today }: Day,
  codes: CheckInCodes,
): Promise<ScreenState['checkIn']> {
  if (!(await appDay(tx)).selfCheckIn) return null;
  const code = codes.of({ tenantId, branchId, date: today });
  return { code, qr: codes.qrOf(code) };
}

async function roomNames(tx: Tx, ids: readonly string[]): Promise<Map<string, string>> {
  const refs = await roomRefs(tx, ids);
  return new Map([...refs].map(([id, r]) => [id, r.name]));
}
