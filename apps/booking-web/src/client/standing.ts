'use client';
// How an appointment stands, as its patient reads it (slice A-11a-05, drawing `A11My`): its badge, and what
// is said over it. The reasons are the four a clinic may give (spec A-11a criterion 39).
import type { MyAppointment, MyTurn } from '@shifa/contracts';
import type { BadgeProps, CalloutProps, IconName } from '@shifa/ui/booking';
import { fullWhen, text, untilWhen, whenOf } from './when.ts';

export interface Standing {
  tone: NonNullable<BadgeProps['tone']>;
  icon: IconName;
  label: string;
}
const badge = (tone: Standing['tone'], icon: IconName, key: Parameters<typeof text>[0]) => ({
  tone,
  icon,
  label: text(key),
});

/** So few before it that the way there begins. */
const NEAR = 3;

export function badgeOf({ state }: MyAppointment, turn: MyTurn | null = null): Standing {
  switch (state) {
    case 'waiting_approval':
      return badge('warning', 'clock', 'stWaiting');
    case 'declined':
      return badge('neutral', 'x-circle', 'stDeclined');
    case 'unanswered':
      return badge('neutral', 'x-circle', 'stUnanswered');
    case 'cancelled':
      return badge('neutral', 'x-circle', 'stCancelled');
    case 'past':
      return badge('neutral', 'check', 'stPast');
    case 'confirmed':
    case 'moved_by_clinic':
      return turnBadge(turn) ?? badge('success', 'check-circle', 'stConfirmed');
  }
}

function turnBadge(turn: MyTurn | null): Standing | null {
  if (turn === null) return null;
  switch (turn.state) {
    case 'called':
      return badge('info', 'users', 'stCalled');
    case 'in_room':
      return badge('info', 'users', 'stInRoom');
    case 'done':
      return badge('neutral', 'check', 'stPast');
    case 'waiting':
    case 'before_arrival':
      if (turn.ahead !== null && turn.ahead <= NEAR) return badge('info', 'users', 'stNear');
      return turn.state === 'waiting' ? badge('info', 'users', 'stArrived') : null;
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
  allowed.length === 1 &&
  allowed[0] === 'call' &&
  (turn === null || turn.state === 'before_arrival');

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
    return { tone: 'warning', icon: 'calendar', title: text('nByClinicTitle'), body: text(body) };
  }
  if (isLate(of, turn)) {
    return { tone: 'info', icon: 'phone', title: text('nLateTitle'), body: text('nLateBody') };
  }
  return null;
}
