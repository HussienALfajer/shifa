// One request on «طلبات الحجز» (slice A-11a-05; `A11Requests`): who, when, with whom, how often they
// stayed away and how long is left, then «قارن الملفين», «ارفض», «اقبل».
import { Badge, Button, cn, Icon } from '@shifa/ui';
import { joined, useAppointmentText } from '../appointments/text.ts';
import { SEX_WORD, usePatientText } from '../patients/text.ts';
import type { OnlineRequest } from './data.ts';
import { agoOf, type Clock, leftOf, useRequestText, whenOf } from './text.ts';

const FACT = 'text-caption leading-body text-text-muted';

export function RequestRow({
  request,
  clock,
  locked,
  busy,
  onAccept,
  onDecline,
  onCompare,
}: {
  request: OnlineRequest;
  clock: Clock;
  /** A support session, or no connection. */
  locked: boolean;
  /** Its «اقبل» is on its way. */
  busy: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onCompare: () => void;
}) {
  const text = useRequestText();
  const days = useAppointmentText();
  const words = usePatientText();
  const { person, noShows } = request;
  const name = person.name ?? text('nameHidden');
  const left = leftOf(text, days, request.decideBy, clock);
  const ago = agoOf(text, request.at, clock.now);
  return (
    <li
      data-testid="online-request"
      className="flex flex-wrap items-center gap-4 p-4 max-lg:flex-col max-lg:items-stretch"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="m-0 text-body leading-body font-semibold">{name}</h2>
          <span className={FACT}>
            {joined(words('ageYears', { count: person.ageYears }), words(SEX_WORD[person.sex]))}
          </span>
          {request.similar !== null && <Badge tone="warning">{text('markSimilar')}</Badge>}
          {request.similar === null && noShows === null && (
            <Badge tone="outline">{text('markNew')}</Badge>
          )}
          {request.kind === 'move' && <Badge tone="outline">{text('markMove')}</Badge>}
        </div>
        <p className="m-0 text-data leading-body">
          <span className="font-semibold">{whenOf(text, days, request, clock)}</span>
          {` · ${joined(request.doctor.name, request.type.name)}`}
          {request.from !== null && (
            <span className="text-text-muted">
              {` · ${text('movedFrom', {
                when: whenOf(text, days, { startsAt: request.from, number: null }, clock),
              })}`}
            </span>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className={FACT}>
            {text(request.source === 'web' ? 'bookedWeb' : 'bookedApp', { ago })}
          </span>
          <span className={FACT}>
            {noShows === null
              ? text('noShowsNew', { sex: person.sex })
              : text('noShows', { sex: person.sex, count: noShows })}
          </span>
          <span
            data-soon={left.soon}
            className={cn(
              'inline-flex items-center gap-1 text-caption leading-body',
              left.soon ? 'font-medium text-status-warning-fg' : 'text-text-muted',
            )}
          >
            <Icon name="clock" size="sm" />
            {left.words}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 max-lg:justify-end">
        {request.similar !== null && (
          <Button
            disabled={locked || busy}
            aria-label={text('compareFor', { name })}
            onClick={onCompare}
          >
            {text('compare')}
          </Button>
        )}
        <Button
          disabled={locked || busy}
          aria-label={text('declineFor', { name })}
          onClick={onDecline}
        >
          {text('decline')}
        </Button>
        <Button
          variant="primary"
          disabled={locked}
          loading={busy}
          aria-label={text('acceptFor', { name })}
          onClick={onAccept}
        >
          {text('accept')}
        </Button>
      </div>
    </li>
  );
}
