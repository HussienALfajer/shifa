'use client';
// How an appointment stands, as its patient reads it (slice A-11a-05, drawing `A11My`): its badge, and what
// is said over it. The reasons are the four a clinic may give (spec A-11a criterion 39).
import type { MyAppointment, MyTurn } from '@shifa/contracts';
import type { BadgeProps, CalloutProps, IconName } from '@shifa/ui/booking';
import { dateIn } from '../lib/time.ts';
import { dayOf, fullWhen, text, untilWhen, whenOf } from './when.ts';

/** Still to come, or waits for the clinic's answer: the others are over and say nothing of a next one. */
export const stands = ({ state }: MyAppointment): boolean =>
  state === 'confirmed' || state === 'moved_by_clinic' || state === 'waiting_approval';

export interface Standing {
  tone: NonNullable<BadgeProps['tone']>;
  /** Only of a neutral one: a status tone carries its own. */
  icon?: IconName;
  label: string;
}
const badge = (
  tone: Standing['tone'],
  key: Parameters<typeof text>[0],
  icon?: IconName,
): Standing => ({ tone, label: text(key), ...(icon === undefined ? {} : { icon }) });

/** So few before it that the way there begins. */
const NEAR = 3;

export function badgeOf({ state }: MyAppointment, turn: MyTurn | null = null): Standing {
  switch (state) {
    case 'waiting_approval':
      return badge('warning', 'stWaiting');
    case 'declined':
      return badge('neutral', 'stDeclined', 'x-circle');
    case 'unanswered':
      return badge('neutral', 'stUnanswered', 'x-circle');
    case 'cancelled':
      return badge('neutral', 'stCancelled', 'x-circle');
    case 'past':
      return badge('neutral', 'stPast', 'check');
    case 'confirmed':
    case 'moved_by_clinic':
      return turnBadge(turn) ?? badge('success', 'stConfirmed');
  }
}

function turnBadge(turn: MyTurn | null): Standing | null {
  if (turn === null) return null;
  switch (turn.state) {
    case 'called':
      return badge('info', 'stCalled');
    case 'in_room':
      return badge('info', 'stInRoom');
    case 'done':
      return badge('neutral', 'stPast', 'check');
    case 'passed':
      return badge('warning', 'stPassed');
    case 'stopped':
      return badge('warning', 'stStopped');
    case 'day_off':
      return badge('neutral', 'stDayOff', 'x-circle');
    case 'cancelled':
      return badge('neutral', 'stCancelled', 'x-circle');
    case 'waiting':
    case 'before_arrival':
      if (turn.ahead !== null && turn.ahead <= NEAR) return badge('info', 'stNear');
      return turn.state === 'waiting' ? badge('info', 'stArrived') : null;
  }
}

export interface Notice {
  tone: NonNullable<CalloutProps['tone']>;
  icon: IconName;
  title: string;
  body: string;
}

const REASONS = {
  doctor_unavailable: 'reasonDoctor',
  other_doctor: 'reasonOther',
  call_us: 'reasonCall',
  day_full: 'reasonFull',
} as const;
type Reason = NonNullable<MyAppointment['reason']>;
const reasonOf = (reason: Reason): string => text(REASONS[reason]);

function moveNotice({ move, branch }: MyAppointment): Notice | null {
  if (move === null) return null;
  const zone = branch.timeZone;
  if (move.state === 'waiting') {
    return {
      tone: 'info',
      icon: 'clock',
      title: text('nMoveWaitTitle'),
      body: text('nMoveWaitBody', {
        when: fullWhen(zone, move.startsAt),
        by: untilWhen(zone, move.decideBy),
      }),
    };
  }
  return {
    tone: 'warning',
    icon: 'info',
    title: text(move.state === 'declined' ? 'nMoveNoTitle' : 'nMoveUnansweredTitle'),
    body:
      move.reason === null
        ? text('nMoveNoBodyPlain')
        : text('nMoveNoBody', { reason: reasonOf(move.reason) }),
  };
}

/** Past the deadline: only the clinic changes it, unless its patient is there already. */
const isLate = ({ allowed }: MyAppointment, turn: MyTurn | null): boolean =>
  allowed.includes('call') &&
  !allowed.includes('move') &&
  !allowed.includes('cancel') &&
  (turn === null || turn.state === 'before_arrival');

/** «موعدك السابق: …», as the clinic had it before its move; a number has a day, its hour was a guess. */
function oldTime({ movedByClinic, queue, branch }: MyAppointment): string[] {
  if (movedByClinic === null) return [];
  const zone = branch.timeZone;
  const { from } = movedByClinic;
  const when = queue === null ? fullWhen(zone, from) : dayOf(zone, dateIn(zone, new Date(from)));
  return [text('nByClinicFrom', { when })];
}

/** `movedFrom`: the time it had until its patient moved it a moment ago. */
export function noticeOf(
  of: MyAppointment,
  { movedFrom, turn }: { movedFrom?: string | undefined; turn: MyTurn | null },
): Notice | null {
  const zone = of.branch.timeZone;
  switch (of.state) {
    case 'waiting_approval':
      return {
        tone: 'info',
        icon: 'clock',
        title: text('nWaitTitle'),
        body: of.decideBy === null ? '' : text('nWaitBody', { when: untilWhen(zone, of.decideBy) }),
      };
    case 'declined':
      return {
        tone: 'warning',
        icon: 'info',
        title: text('nDeclinedTitle'),
        body: of.reason === null ? '' : text('nReason', { reason: reasonOf(of.reason) }),
      };
    case 'unanswered':
      return {
        tone: 'warning',
        icon: 'info',
        title: text('nUnansweredTitle'),
        body: text('nUnansweredBody'),
      };
    case 'cancelled': {
      const own = of.endedBy === 'patient';
      return {
        tone: own ? 'success' : 'warning',
        icon: own ? 'check-circle' : 'info',
        title: text('nCancelledTitle'),
        body: text(own ? 'nCancelledYou' : 'nCancelledClinic'),
      };
    }
    case 'past':
      return null;
    case 'confirmed':
    case 'moved_by_clinic':
      return aheadNotice(of, movedFrom, turn);
  }
}

function aheadNotice(
  of: MyAppointment,
  movedFrom: string | undefined,
  turn: MyTurn | null,
): Notice | null {
  const zone = of.branch.timeZone;
  if (of.unavailable) {
    return { tone: 'warning', icon: 'phone', title: text('nAwayTitle'), body: text('nAwayBody') };
  }
  if (movedFrom !== undefined) {
    return {
      tone: 'success',
      icon: 'check-circle',
      title: text('nMovedTitle'),
      body: text('nMovedBody', { when: whenOf(zone, { startsAt: movedFrom, queue: null }) }),
    };
  }
  const move = moveNotice(of);
  if (move !== null) return move;
  if (of.state === 'moved_by_clinic') {
    const body =
      of.queue !== null ? 'nByClinicNumber' : isLate(of, turn) ? 'nLateBody' : 'nByClinicBody';
    return {
      tone: 'warning',
      icon: 'calendar',
      title: text('nByClinicTitle'),
      body: [...oldTime(of), text(body)].join(' '),
    };
  }
  if (isLate(of, turn)) {
    return { tone: 'info', icon: 'phone', title: text('nLateTitle'), body: text('nLateBody') };
  }
  return null;
}
