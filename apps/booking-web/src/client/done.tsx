'use client';
// The result (slice A-11a-05, spec A-11a criteria 27, 57; drawing `A11Book`: `done`, `doneQueue`,
// `pending`, `pendingQueue`): what was booked or asked for, what to bring, and the clinic's messages.
import type { BookedAppointment } from '@shifa/contracts';
import { cn, Icon } from '@shifa/ui/booking';
import { useEffect } from 'react';
import { ltr } from '../lib/ltr.ts';
import { specialtyWord } from '../lib/say.ts';
import { Card, Fact, Facts, H2, LinkButton } from '../ui/bits.tsx';
import { CalendarButton, DirectionsButton, doctorOf, PlaceFact, ShareButton } from './facts.tsx';
import { ACTS, BigWhen, CAPTION, Title } from './look.tsx';
import { dayOf, minutesWords, text, untilWhen, whenOf } from './when.ts';
import { nameOf } from './who.ts';

/** `PATIENT_BOOKING_RULES.arriveMinutes`, without the schemas it stands among. */
const ARRIVE_MINUTES = 10;

function words({ queue, state, decideBy, branch }: BookedAppointment) {
  const zone = branch.timeZone;
  const when = decideBy === null ? '' : untilWhen(zone, decideBy);
  const number = queue === null ? '' : ltr(String(queue.number));
  if (state === 'waiting_approval') {
    return {
      title: text('pendingTitle'),
      body:
        queue === null
          ? text('pendingBody', { when })
          : text('pendingNumberBody', { number, when }),
    };
  }
  return queue === null
    ? { title: text('doneTitle'), body: text('doneBody') }
    : {
        title: text('doneNumberTitle', { number, day: dayOf(zone, queue.date) }),
        body: text('doneNumberBody'),
      };
}

export function Done({ booked }: { booked: BookedAppointment }) {
  const { branch, doctor, type, person, queue, bring, optIn, appLink } = booked;
  const waits = booked.state === 'waiting_approval';
  const { title, body } = words(booked);
  // Back at a page that waits: the address is the appointment's own, which says what became of it.
  useEffect(() => {
    if (!waits) return;
    const back = () => {
      if (document.visibilityState === 'visible') location.reload();
    };
    document.addEventListener('visibilitychange', back);
    return () => {
      document.removeEventListener('visibilitychange', back);
    };
  }, [waits]);
  const what =
    queue === null || doctor.specialty === null ? type.name : specialtyWord(text, doctor.specialty);
  return (
    <>
      <section className="flex flex-col gap-3">
        <span
          className={cn(
            'grid size-(--shifa-width-14) place-items-center rounded-pill',
            waits
              ? 'bg-status-info-bg text-status-info-fg'
              : 'bg-status-success-bg text-status-success-fg',
          )}
        >
          <Icon name={waits ? 'clock' : 'check'} size="md" />
        </span>
        <Title>{title}</Title>
        <p className="m-0">{body}</p>
      </section>
      <Card>
        <BigWhen title={whenOf(branch.timeZone, booked)}>
          {text('detailLine', { doctor: doctorOf(doctor.name), type: what })}
        </BigWhen>
        <Facts>
          <Fact icon="user">{nameOf(person.name)}</Fact>
          <PlaceFact {...booked} />
          <Fact icon="clock">
            {queue === null
              ? text('comeEarly', { minutes: minutesWords(ARRIVE_MINUTES) })
              : text('comeEarlyNumber')}
          </Fact>
          {bring !== null && <Fact icon="file-text">{text('bring', { what: bring })}</Fact>}
        </Facts>
        {!waits && (
          <div className={ACTS}>
            <CalendarButton of={booked} variant="primary" />
            <DirectionsButton branch={branch} />
            <ShareButton of={booked} />
          </div>
        )}
      </Card>
      {optIn !== null && (
        <Card>
          <h2 className={H2}>{text(waits ? 'remindTitlePending' : 'remindTitle')}</h2>
          <p className="m-0">{text('remindBody')}</p>
          <div className={ACTS}>
            <LinkButton href={optIn.link} icon="share">
              {text('remindButton')}
            </LinkButton>
          </div>
        </Card>
      )}
      {appLink !== null && (
        <p className={CAPTION}>
          {text('appBody')}{' '}
          <a href={appLink} className="text-brand-primary underline">
            {text('getApp')}
          </a>
        </p>
      )}
      <div className={ACTS}>
        <LinkButton href="/my" variant="ghost">
          {text('mine')}
        </LinkButton>
      </div>
    </>
  );
}
