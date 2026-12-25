'use client';
// One appointment (slice A-11a-05, drawing `A11My`: `one`, `late`, `pending`, `declined`, `noAnswer`,
// `byClinic`, `moved`, `moveWait`, `moveNo`, `cancelled`, `day`): what it is, how it stands, what may be done
// now, and on its day the turn, read again by itself.
import type { MyAppointment, MyAppointmentDetail, MyTurn } from '@shifa/contracts';
import { Badge, Button, Callout } from '@shifa/ui/booking';
import { type ReactNode, useEffect, useEffectEvent, useState } from 'react';
import { bookHref } from '../lib/links.ts';
import { ltr } from '../lib/ltr.ts';
import { specialtyWord } from '../lib/say.ts';
import { dateIn } from '../lib/time.ts';
import { Card, Fact, Facts, H1, LinkButton, TEXT_LINK } from '../ui/bits.tsx';
import { call, now } from './call.ts';
import { rememberPerson } from './draft.ts';
import { CalendarButton, DirectionsButton, doctorOf, PlaceFact } from './facts.tsx';
import {
  ACTS,
  BigWhen,
  CAPTION,
  CallUs,
  Nearest,
  PageFailed,
  Tiles,
  Title,
  tileNumber,
} from './look.tsx';
import { type Home, Loading } from './my-app.tsx';
import { CancelDialog } from './my-cancel.tsx';
import { badgeOf, noticeOf } from './standing.ts';
import { dayOf, minutesWords, text, timeAhead, untilWhen, whenOf } from './when.ts';
import { nameOf } from './who.ts';

const POLL = 20_000;
const isAhead = ({ state }: MyAppointment) => state === 'confirmed' || state === 'moved_by_clinic';
const isToday = ({ branch, startsAt }: MyAppointment) =>
  dateIn(branch.timeZone, now()) === dateIn(branch.timeZone, new Date(startsAt));

/** The turn on the day, every twenty seconds while the page is in front. */
function useTurn(of: MyAppointment | undefined): { turn: MyTurn | null; failed: boolean } {
  const id = of && isAhead(of) && isToday(of) ? of.id : null;
  const [read, setRead] = useState<{ id: string; turn: MyTurn | null; failed: boolean } | null>(
    null,
  );
  useEffect(() => {
    if (id === null) return;
    let left = false;
    const ask = async () => {
      if (document.visibilityState === 'hidden') return;
      const answer = await call<MyTurn>('GET', `/patient/appointments/${id}/turn`);
      if (left) return;
      setRead((old) =>
        answer.kind === 'ok'
          ? { id, turn: answer.data, failed: false }
          : {
              id,
              turn: answer.kind === 'lost' ? (old?.turn ?? null) : null,
              failed: answer.kind === 'lost',
            },
      );
    };
    void ask();
    const timer = setInterval(() => void ask(), POLL);
    const back = () => void ask();
    document.addEventListener('visibilitychange', back);
    return () => {
      left = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', back);
    };
  }, [id]);
  return read !== null && read.id === id ? read : { turn: null, failed: false };
}

/** The patient may still come or not: a queue that stands still changes nothing in that (OD-297). */
const isToCome = ({ state }: MyTurn): boolean => state === 'before_arrival' || state === 'stopped';

/** From its check-in on a number or a time is the clinic's to change (OD-291). */
const asOfNow = (of: MyAppointment, turn: MyTurn | null): MyAppointment =>
  turn === null || isToCome(turn) ? of : { ...of, allowed: ['call'] };

export interface MyOneProps {
  id: string;
  home: Home;
  /** As the list has it, until its own read comes. */
  known: MyAppointment | undefined;
  movedFrom: string | undefined;
  online: boolean;
  onChanged: (next: MyAppointment) => void;
  /** Its own read, newer than the list's: what a move begins from. */
  onRead: (next: MyAppointment) => void;
  onSignedOut: () => void;
}

export function MyOne(props: MyOneProps) {
  const { id, home, known, movedFrom, online, onChanged } = props;
  const onRead = useEffectEvent(props.onRead);
  const onSignedOut = useEffectEvent(props.onSignedOut);
  const [read, setRead] = useState<MyAppointmentDetail | 'none' | 'lost' | null>(null);
  const [round, setRound] = useState(0);
  const [cancels, setCancels] = useState(false);
  useEffect(() => {
    let left = false;
    void call<MyAppointmentDetail>('GET', `/patient/appointments/${id}`).then((answer) => {
      if (left) return;
      if (answer.kind === 'ok') {
        setRead(answer.data);
        onRead(answer.data);
      } else if (answer.kind === 'refused' && answer.status === 401) onSignedOut();
      else setRead(answer.kind === 'refused' && answer.status === 404 ? 'none' : 'lost');
    });
    return () => {
      left = true;
    };
    // Read again on a press, and after a change of its own.
  }, [id, round]);
  const detail = typeof read === 'object' && read !== null ? read : undefined;
  const last: MyAppointment | undefined = detail ?? known;
  const { turn, failed } = useTurn(last);
  const of = last && asOfNow(last, turn);
  const again = () => {
    setRound((n) => n + 1);
  };
  const back = (
    <a href="#" className={TEXT_LINK}>
      {text('allMine')}
    </a>
  );
  if (of === undefined) {
    if (read === null) return <Loading />;
    if (read === 'lost') return <PageFailed phone={home.phone} onRetry={again} />;
    return (
      <>
        {back}
        <Callout tone="info" title={text('notFoundOne')}>
          {text('emptyBody')}
        </Callout>
      </>
    );
  }
  const badge = badgeOf(of, turn);
  const notice = noticeOf(of, { movedFrom, turn });
  const zone = of.branch.timeZone;
  return (
    <>
      {back}
      {notice !== null && (
        <Callout tone={notice.tone} icon={notice.icon} title={notice.title}>
          {notice.body}
        </Callout>
      )}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-1">
            <Title className={H1}>
              {of.queue !== null && isToday(of) && isAhead(of)
                ? text('dayTitleNumber', {
                    day: dayOf(zone, of.queue.date),
                    number: ltr(String(of.queue.number)),
                  })
                : whenOf(zone, of)}
            </Title>
            <span className={CAPTION}>{nameOf(of.person.name)}</span>
          </div>
          <Badge tone={badge.tone} {...(badge.icon === undefined ? {} : { icon: badge.icon })}>
            {badge.label}
          </Badge>
        </div>
        {turn !== null && <Turn turn={turn} zone={zone} failed={failed} />}
        <About of={of} />
        <Acts
          of={of}
          home={home}
          online={online}
          inside={turn !== null && !isToCome(turn)}
          onCancel={() => {
            setCancels(true);
          }}
          onRebook={(pick) => {
            rememberPerson(of.person.id, '');
            const { doctor, branch, type } = of;
            window.location.assign(
              bookHref({
                doctor: doctor.slug ?? '',
                branch: branch.slug,
                type: type.id,
                ...('startsAt' in pick ? { at: pick.startsAt } : { queue: pick }),
              }),
            );
          }}
          nearest={detail?.nearest ?? []}
        />
      </Card>
      <CancelDialog
        of={of}
        open={cancels}
        onClose={() => {
          setCancels(false);
        }}
        onCancelled={(next) => {
          setCancels(false);
          setRead(null);
          onChanged(next);
          again();
        }}
        onStale={again}
      />
    </>
  );
}

function About({ of }: { of: MyAppointment }) {
  const { doctor, type, changeUntil, allowed, bring, queue, branch } = of;
  const what = [
    ...(doctor.specialty === null ? [] : [specialtyWord(text, doctor.specialty)]),
    type.name,
  ].join(' · ');
  const until =
    !allowed.includes('cancel') || of.state === 'waiting_approval'
      ? null
      : queue !== null
        ? text('changeNumber2')
        : changeUntil === null
          ? null
          : text('changeUntilShort', { when: untilWhen(branch.timeZone, changeUntil) });
  return (
    <Facts>
      <Fact icon="stethoscope">
        <b className="font-semibold">{doctorOf(doctor.name)}</b>
        <small className="text-caption leading-body text-text-muted">{what}</small>
      </Fact>
      <PlaceFact {...of} />
      {until !== null && <Fact icon="clock">{until}</Fact>}
      {bring !== null && of.state !== 'past' && (
        <Fact icon="file-text">{text('bring', { what: bring })}</Fact>
      )}
    </Facts>
  );
}

function Turn({ turn, zone, failed }: { turn: MyTurn; zone: string; failed: boolean }) {
  const { state, now: inRoom, yours, ahead, aheadEstimated, expectedAt, delayMinutes } = turn;
  const said: Partial<Record<MyTurn['state'], ReactNode>> = {
    called: text('calledNow'),
    in_room: text('inRoomNow'),
    done: text('visitDone'),
    passed: text('passedNow'),
    stopped: text('stoppedNow'),
    day_off: text('dayOffNow'),
    cancelled: text('nCancelledClinic'),
  };
  const word = said[state];
  if (word !== undefined) return <BigWhen title={word} />;
  return (
    <>
      {yours !== null && (
        <Tiles
          tiles={[
            { label: text('nowNumber'), value: tileNumber(inRoom) },
            { label: text('yourNumber'), value: tileNumber(yours), mine: true },
            {
              label: text(aheadEstimated ? 'aheadAbout' : 'aheadOf'),
              value: tileNumber(ahead),
            },
          ]}
        />
      )}
      <BigWhen title={text('expectedAt', { time: timeAhead(zone, expectedAt ?? turn.startsAt) })}>
        {failed
          ? text('turnFailed')
          : delayMinutes !== null && delayMinutes > 0
            ? text('delayed', { minutes: minutesWords(delayMinutes) })
            : text('onTime')}
      </BigWhen>
    </>
  );
}

function Acts({
  of,
  home,
  online,
  inside,
  onCancel,
  onRebook,
  nearest,
}: {
  of: MyAppointment;
  home: Home;
  online: boolean;
  /** From the check-in to the end of the visit: nothing to do here but to be seen. */
  inside: boolean;
  onCancel: () => void;
  onRebook: Parameters<typeof Nearest>[0]['onPick'];
  nearest: MyAppointmentDetail['nearest'];
}) {
  const { allowed, state, queue, branch, doctor, type } = of;
  const phone = of.branch.phone ?? home.phone;
  if (allowed.includes('rebook')) {
    return (
      <>
        {online && nearest.length > 0 && doctor.slug !== null && (
          <>
            <b className="font-semibold">{text('nearSame')}</b>
            <Nearest zone={branch.timeZone} nearest={nearest} onPick={onRebook} />
          </>
        )}
        <div className={ACTS}>
          {online && doctor.slug !== null && (
            <LinkButton
              href={bookHref({ doctor: doctor.slug, branch: branch.slug, type: type.id })}
              onClick={() => {
                rememberPerson(of.person.id, '');
              }}
            >
              {text('allTimes')}
            </LinkButton>
          )}
          <CallUs phone={phone} />
        </div>
      </>
    );
  }
  if (state === 'waiting_approval') {
    return (
      <div className={ACTS}>
        <Button disabled={!online} onClick={onCancel}>
          {text('cancelRequest')}
        </Button>
      </div>
    );
  }
  const moves = allowed.includes('move') && doctor.slug !== null && of.clinic.address !== null;
  const cancels = allowed.includes('cancel');
  return (
    <div className={ACTS}>
      {!cancels && <CallUs phone={phone} variant={inside ? 'secondary' : 'primary'} />}
      {moves &&
        (online ? (
          <LinkButton href={`#${of.id}/move`} icon="calendar" variant="primary">
            {text('moveIt')}
          </LinkButton>
        ) : (
          <Button variant="primary" startIcon="calendar" disabled>
            {text('moveIt')}
          </Button>
        ))}
      {cancels && queue === null && (
        <Button disabled={!online} onClick={onCancel}>
          {text('cancelIt')}
        </Button>
      )}
      {cancels && queue === null && of.move?.state === 'declined' && <CallUs phone={phone} />}
      <DirectionsButton branch={branch} />
      {cancels && queue !== null && (
        <>
          <CallUs phone={phone} />
          <Button variant="ghost" disabled={!online} onClick={onCancel}>
            {text('cancelNumber')}
          </Button>
        </>
      )}
      {cancels && <CalendarButton of={of} variant="ghost" />}
    </div>
  );
}
