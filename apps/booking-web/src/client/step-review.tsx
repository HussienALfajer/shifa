'use client';
// Step 4 (slice A-11a-05, drawing `A11Book`: `review`, `reviewQueue`, `reviewFollow`, `reviewAsk`,
// `known`, `reconsent`, `saving`, `fail`): the booking in full before anything is written, and the one
// button that writes it. A lost answer is asked again and never books twice.
import type { BookingReview, PrivacyText } from '@shifa/contracts';
import { Button, Checkbox, SkeletonGroup, SkeletonText } from '@shifa/ui/booking';
import { type ReactNode, useEffect, useEffectEvent, useState } from 'react';
import { ltr } from '../lib/ltr.ts';
import { feeLine, specialtyWord } from '../lib/say.ts';
import { Card, Fact, Facts, TEXT_LINK } from '../ui/bits.tsx';
import { call } from './call.ts';
import { doctorOf, placeWords, streetWords } from './facts.tsx';
import { CAPTION, StepActs, Title, useOnline } from './look.tsx';
import { TroubleNote } from './trouble.tsx';
import type { Booking } from './use-booking.ts';
import { minutesBetween, minutesWords, text, untilWhen, whenOf } from './when.ts';
import { chosenLine, nameOf } from './who.ts';

export function StepReview({ booking }: { booking: Booking }) {
  const { draft, session, persons, trouble, busy, go, review, confirm, update } = booking;
  const [read, setRead] = useState<BookingReview | null>(null);
  const [round, setRound] = useState(0);
  const online = useOnline();
  const ask = useEffectEvent(review);
  const holdId = draft?.hold?.id;
  useEffect(() => {
    let left = false;
    void ask().then((next) => {
      if (!left) setRead(next);
    });
    return () => {
      left = true;
    };
  }, [round, holdId]);
  if (draft === null) return null;
  if (read === null) {
    return (
      <>
        <Title>{text('reviewTitle')}</Title>
        {trouble === null ? (
          <Card>
            <SkeletonGroup label={text('loading')}>
              <SkeletonText lines={6} />
            </SkeletonGroup>
          </Card>
        ) : (
          <TroubleNote booking={booking} />
        )}
        {trouble !== null && (
          <StepActs
            onBack={() => {
              go('who');
            }}
          >
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                go('review');
                setRound((n) => n + 1);
              }}
            >
              {text('tryAgain')}
            </Button>
          </StepActs>
        )}
      </>
    );
  }
  const stale = session !== null && (session.consentVersion ?? 0) < session.currentVersion;
  const agreed = session !== null && draft.agreed === session.currentVersion;
  const ok = trouble?.kind === 'fail' ? 'tryAgain' : read.needsApproval ? 'sendRequest' : 'confirm';
  return (
    <>
      <Title>{text('reviewTitle')}</Title>
      {session !== null && (
        <p className={CAPTION}>{text('provenPhone', { phone: ltr(session.phoneMasked) })}</p>
      )}
      <Card>
        <Rows read={read} line={chosenLine(draft.who, persons)} go={go} />
        <Terms read={read} />
      </Card>
      {stale && (
        <NewPrivacy
          agreed={agreed}
          onAgree={(next) => {
            update({ agreed: next ? session.currentVersion : null });
          }}
        />
      )}
      <TroubleNote booking={booking} />
      <StepActs
        onBack={() => {
          go('who');
        }}
      >
        <Button
          variant="primary"
          size="lg"
          startIcon="check"
          loading={busy}
          disabled={!online || (stale && !agreed)}
          onClick={() => void confirm()}
        >
          {text(ok)}
        </Button>
      </StepActs>
    </>
  );
}

function Row({
  label,
  value,
  note,
  onChange,
  changeLabel,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  onChange?: () => void;
  changeLabel?: string;
}) {
  return (
    <div className="site-review grid items-baseline gap-3 border-t border-border-default py-3 text-data leading-body first:border-t-0 first:pt-0">
      <dt className="text-text-muted">{label}</dt>
      <dd className="m-0 flex min-w-0 items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col items-start">
          <b className="font-semibold break-words">{value}</b>
          {note !== undefined && note !== '' && (
            <small className="text-caption leading-body text-text-muted">{note}</small>
          )}
        </span>
        {onChange && (
          <Button variant="ghost" size="sm" aria-label={changeLabel} onClick={onChange}>
            {text('change')}
          </Button>
        )}
      </dd>
    </div>
  );
}

function Rows({
  read,
  line,
  go,
}: {
  read: BookingReview;
  line: string | undefined;
  go: Booking['go'];
}) {
  const { doctor, type, fee, queue, branch, person } = read;
  return (
    <dl className="m-0 flex flex-col">
      <Row
        label={text(queue === null ? 'rowTime' : 'rowNumber')}
        value={whenOf(branch.timeZone, read)}
        note={
          queue === null
            ? text('typeMinutes', { type: type.name, minutes: minutesWords(type.minutes) })
            : type.name
        }
        changeLabel={text('changeTime')}
        onChange={() => {
          go('time');
        }}
      />
      <Row
        label={text('rowPatient')}
        value={nameOf(person.name)}
        note={line}
        changeLabel={text('changePerson')}
        onChange={() => {
          go('who');
        }}
      />
      <Row
        label={text('rowDoctor')}
        value={doctorOf(doctor.name)}
        note={doctor.specialty === null ? undefined : specialtyWord(text, doctor.specialty)}
      />
      <Row label={text('rowPlace')} value={placeWords(read)} note={streetWords(read)} />
      <Row
        label={text('rowFee')}
        value={feeLine(text, fee)}
        note={text(fee.kind === 'service' ? 'feePay' : 'feeAsk')}
      />
    </dl>
  );
}

/** How early to come, until when it may be changed, and that the clinic answers first. */
function Terms({ read }: { read: BookingReview }) {
  const { arriveBefore, startsAt, changeUntil, needsApproval, decideBy, bring, branch } = read;
  const zone = branch.timeZone;
  return (
    <Facts>
      <Fact icon="clock">
        {arriveBefore === null
          ? text('comeEarlyNumber')
          : text('comeEarly', { minutes: minutesWords(minutesBetween(arriveBefore, startsAt)) })}
      </Fact>
      <Fact icon="calendar">{changeWords(zone, changeUntil)}</Fact>
      {needsApproval && decideBy !== null && (
        <Fact icon="info">{text('needsApproval', { when: untilWhen(zone, decideBy) })}</Fact>
      )}
      {bring !== null && <Fact icon="file-text">{text('bring', { what: bring })}</Fact>}
    </Facts>
  );
}

/** Null: a number, the patient's until it is called. */
function changeWords(zone: string, until: string | null): string {
  if (until === null) return text('changeNumber2');
  return Date.parse(until) <= Date.now()
    ? text('changePhoneOnly')
    : text('changeUntil', { when: untilWhen(zone, until) });
}

/** The text changed since the last booking (criterion 52). */
function NewPrivacy({ agreed, onAgree }: { agreed: boolean; onAgree: (agreed: boolean) => void }) {
  const [change, setChange] = useState<string>();
  useEffect(() => {
    void call<PrivacyText>('GET', '/public/privacy').then((answer) => {
      if (answer.kind === 'ok') setChange(answer.data.changes[0]);
    });
  }, []);
  return (
    <Card>
      <Checkbox
        checked={agreed}
        onCheckedChange={onAgree}
        description={
          change === undefined ? text('agreeNewNote') : text('agreeNewChange', { change })
        }
      >
        {text('agreeNew')}
      </Checkbox>
      <a href="/privacy" target="_blank" rel="noopener" className={TEXT_LINK}>
        {text('readChanges')}
      </a>
    </Card>
  );
}
