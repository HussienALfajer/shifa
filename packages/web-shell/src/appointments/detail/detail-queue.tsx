// The detail's arrival (slice A-05-14; drawing `A05Arrival` `detail`, `late`, `notToday`, `noShow`,
// `done`; contract section arrival): a late arrival explained, a booking of another day with «حضر»
// and «لم يحضر» closed and the two ways out, then for `queue.manage` «حضر» (with the ticket),
// «لم يحضر» asked once, «حضر الآن» undoing a no-show, the ticket's reprint while waiting, and
// for `queue.call` «تراجع: أعِده إلى الغرفة» on a visit done today. Each change reads the detail
// and the calendar again (`onChanged`).
import { Button, Callout } from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { isSupport } from '../../guard.ts';
import { holds } from '../../patients/data.ts';
import { useArrival } from '../../queue/use-arrival.tsx';
import type { AppointmentDetail } from '../data.ts';
import { longDay, useAppointmentText } from '../text.ts';
import { dayIn, wallClock } from '../time.ts';

/** Past this many minutes late, the arrival takes its place by arrival (`LateArrival`). */
const LATE_LIMIT_MINUTES = 10;

export function DetailNotices({ d, zone }: { d: AppointmentDetail; zone: string }) {
  const text = useAppointmentText();
  const open = d.status === 'booked' || d.status === 'confirmed';
  return (
    <>
      {d.lateArrival && d.queue?.arrivedAt && (
        <Callout
          tone="info"
          icon="clock"
          title={text('lateTitle', { minutes: d.lateArrival.minutes })}
        >
          {text('lateText', {
            start: wallClock(d.start, zone),
            arrived: wallClock(d.queue.arrivedAt, zone),
            limit: LATE_LIMIT_MINUTES,
          })}
        </Callout>
      )}
      {open && d.dayRefusal === 'not_today' && (
        <Callout
          tone="warning"
          title={text('notTodayTitle', { day: longDay(text, dayIn(d.start, zone)) })}
        >
          {text('notTodayText')}
        </Callout>
      )}
      {open && d.dayRefusal === 'outside_arrival_window' && (
        <Callout tone="warning" title={text('outsideWindowTitle')}>
          {text('outsideWindowText')}
        </Callout>
      )}
    </>
  );
}

export function DetailQueueActions({
  d,
  zone,
  onChanged,
}: {
  d: AppointmentDetail;
  zone: string;
  onChanged: () => void;
}) {
  const text = useAppointmentText();
  const session = useSignedIn();
  const arrival = useArrival(zone, onChanged);
  const [asking, setAsking] = useState(false);
  const manage = holds(session, 'queue.manage') && !isSupport(session);
  const call = holds(session, 'queue.call') && !isSupport(session);
  if (!manage && !call) return null;
  const { allowed, status } = d;
  const busy = arrival.busy === d.id;
  const name = d.patient.displayName;
  const open = status === 'booked' || status === 'confirmed';
  // Another day: the two buttons stay, closed, beside the reason (`notToday`).
  const closedDay = open && d.dayRefusal !== null;

  if (asking) {
    return (
      <div
        role="group"
        aria-label={text('noShowAsk', { name })}
        className="flex flex-col gap-3 rounded-card border border-border-default p-4"
      >
        <h3 className="m-0 text-body font-semibold">{text('noShowAsk', { name })}</h3>
        <p className="m-0 text-data text-text-muted">
          {text(status === 'waiting' ? 'noShowBodyWaiting' : 'noShowBody')}
        </p>
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setAsking(false);
            }}
          >
            {text('goBack')}
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={() => {
              void arrival.noShow(d.id, name).then(() => {
                setAsking(false);
              });
            }}
          >
            {text('noShowConfirm')}
          </Button>
        </div>
      </div>
    );
  }

  const buttons = [];
  if (manage && open && (allowed.arrive || closedDay)) {
    buttons.push(
      <Button
        key="arrive"
        variant="primary"
        startIcon="check"
        disabled={!allowed.arrive}
        loading={busy}
        onClick={() => {
          arrival.arrive(d.id, name);
        }}
      >
        {text('arrive')}
      </Button>,
    );
  }
  // A patient who checked in and left too (`waiting`).
  if (manage && ((open && closedDay) || allowed.noShow)) {
    buttons.push(
      <Button
        key="no-show"
        variant="secondary"
        disabled={!allowed.noShow}
        onClick={() => {
          setAsking(true);
        }}
      >
        {text('statusNoShow')}
      </Button>,
    );
  }
  if (manage && status === 'no_show' && allowed.arrive) {
    buttons.push(
      <Button
        key="undo"
        variant="secondary"
        startIcon="check"
        loading={busy}
        onClick={() => {
          arrival.arrive(d.id, name);
        }}
      >
        {text('undoNoShow')}
      </Button>,
    );
  }
  if (manage && status === 'waiting') {
    buttons.push(
      <Button
        key="reprint"
        variant="secondary"
        startIcon="printer"
        onClick={() => {
          arrival.reprint(d.id);
        }}
      >
        {text('reprintTicket')}
      </Button>,
    );
  }
  // A visit done on another day comes with `not_today` (the server refuses its reopen).
  if (call && status === 'done' && d.dayRefusal === null) {
    buttons.push(
      <Button
        key="reopen"
        variant="ghost"
        loading={busy}
        onClick={() => {
          arrival.reopen(d.id);
        }}
      >
        {text('reopen')}
      </Button>,
    );
  }
  if (buttons.length === 0) return arrival.view;
  return (
    <>
      <div className="flex flex-wrap gap-2">{buttons}</div>
      {arrival.view}
    </>
  );
}
