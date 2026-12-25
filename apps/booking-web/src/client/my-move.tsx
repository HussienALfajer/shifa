'use client';
// Moving an appointment (slice A-11a-05, spec A-11a criteria 24, 37, 38; drawing `A11My`: `move`, `moveAsk`):
// another free time of the same doctor and type. Where the doctor approves, the old time stays the
// patient's until the clinic answers.
import type { MyAppointment } from '@shifa/contracts';
import { Button, Callout } from '@shifa/ui/booking';
import { useState } from 'react';
import { TEXT_LINK } from '../ui/bits.tsx';
import { call, newId } from './call.ts';
import type { Pick } from './draft.ts';
import { doctorOf } from './facts.tsx';
import { CAPTION, CallUs, StepActs, Title } from './look.tsx';
import type { Home } from './my-app.tsx';
import { DaysAndTimes, useFreeTime } from './step-time.tsx';
import { fullWhen, text, timeOf } from './when.ts';

type Key = Parameters<typeof text>[0];
const REFUSED: Record<string, Key> = {
  slot_taken: 'moveTaken',
  overlaps_own: 'moveOverlaps',
  too_late: 'tooLate',
  moves_used: 'moveUsed',
  move_waiting: 'moveWaiting',
  limit_reached: 'moveSameDay',
  online_off: 'moveOff',
  call_clinic: 'moveOff',
  not_movable: 'moveOff',
  stale: 'changedMeanwhile',
};
/** Another time will not help: the clinic does it. */
const BY_PHONE: readonly Key[] = ['tooLate', 'moveUsed', 'moveOff'];

export function MyMove({
  home,
  of,
  onMoved,
  onRead,
}: {
  home: Home;
  of: MyAppointment;
  onMoved: (next: MyAppointment, from?: string) => void;
  onRead: (next: MyAppointment) => void;
}) {
  const { clinic, doctor, branch, type } = of;
  const zone = branch.timeZone;
  const [free] = useState(() =>
    clinic.address === null || doctor.slug === null
      ? null
      : { address: clinic.address, doctor: doctor.slug, branch: branch.slug, typeId: type.id },
  );
  const times = useFreeTime(free, zone);
  const [pick, setPick] = useState<Pick | null>(null);
  const [sent, setSent] = useState<{ id: string; at: string } | null>(null);
  const [error, setError] = useState<Key | null>(free === null ? 'moveOff' : null);
  const [busy, setBusy] = useState(false);
  const at = pick !== null && 'startsAt' in pick ? pick.startsAt : null;
  const asks = times.answer?.kind === 'ok' && times.answer.data.needsApproval;
  const phone = branch.phone ?? home.phone;
  const go = async (startsAt: string) => {
    // The same time again after a lost answer is the same move.
    const id = sent?.at === startsAt ? sent.id : newId();
    setSent({ id, at: startsAt });
    setBusy(true);
    setError(null);
    const answer = await call<MyAppointment>('POST', `/patient/appointments/${of.id}/move`, {
      id,
      startsAt,
      expectedUpdatedAt: of.updatedAt,
    });
    if (answer.kind === 'ok') {
      const waits = answer.data.move?.state === 'waiting';
      onMoved(answer.data, waits ? undefined : of.startsAt);
      window.location.replace(`#${of.id}`);
      return;
    }
    setBusy(false);
    setPick(null);
    if (answer.kind === 'lost') {
      setError('notSent');
      setPick({ startsAt });
      return;
    }
    if (answer.error.code === 'stale') {
      // Moved from what it is now, or shown as it is when it may not be moved any more.
      const fresh = await call<MyAppointment>('GET', `/patient/appointments/${of.id}`);
      if (fresh.kind === 'ok') onRead(fresh.data);
      if (fresh.kind === 'ok' && !fresh.data.allowed.includes('move')) {
        window.location.replace(`#${of.id}`);
        return;
      }
    }
    setError(REFUSED[answer.error.code] ?? 'notSent');
    times.retry();
  };
  return (
    <>
      <a href={`#${of.id}`} className={TEXT_LINK}>
        {text('backToOne')}
      </a>
      <Title>{text('moveIt')}</Title>
      <div className="flex flex-col gap-0.5 rounded-control border border-border-default bg-bg-surface p-4 leading-body">
        <small className={CAPTION}>{text('moveNow')}</small>
        <b className="font-semibold">{fullWhen(zone, of.startsAt)}</b>
        <small className={CAPTION}>
          {[doctorOf(doctor.name), type.name, of.person.name.given].join(' · ')}
        </small>
      </div>
      {asks && (
        <Callout tone="info" title={text('moveAskTitle')}>
          {text('moveAskBody')}
        </Callout>
      )}
      {free !== null && (
        <DaysAndTimes
          free={times}
          zone={zone}
          pick={pick}
          onPick={setPick}
          phone={phone}
          city={null}
          title={text('newTime')}
          timesOnly
        />
      )}
      <p className={CAPTION}>{text('moveNote', { count: of.movesLeft })}</p>
      {error !== null && (
        <div role="alert">
          <Callout tone="warning">{text(error)}</Callout>
        </div>
      )}
      <StepActs>
        <Button
          variant="primary"
          size="lg"
          loading={busy}
          disabled={at === null}
          onClick={() => {
            if (at !== null) void go(at);
          }}
        >
          {at === null
            ? text('pickTime')
            : text(asks ? 'askMoveTo' : 'moveTo', { time: timeOf(zone, at) })}
        </Button>
        {error !== null && BY_PHONE.includes(error) && <CallUs phone={phone} size="lg" />}
      </StepActs>
    </>
  );
}
