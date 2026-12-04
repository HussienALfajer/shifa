// The walk-in saved (slice A-05-14; `A05WalkIn` `saved`): who was added to whose queue, whether
// the ticket was printed, the number large with the doctor, room, place and expected time, the
// chart, type and source, and the ticket itself.
import { Callout, DescriptionList } from '@shifa/ui';
import { wallClock } from '../../appointments/time.ts';
import { useQueueText } from '../text.ts';
import { TicketView } from '../ticket-view.tsx';
import type { WalkInResult } from './data.ts';

export function WalkInSaved({
  result,
  doctor,
  room,
  printed,
  timeZone,
}: {
  result: WalkInResult;
  doctor: string;
  room: string | null;
  printed: boolean;
  timeZone: string;
}) {
  const text = useQueueText();
  const { entry, ticket } = result;
  const time = entry.expectedAt ? wallClock(entry.expectedAt, timeZone) : '—';
  const ahead = entry.ahead ?? 0;
  return (
    <div className="flex flex-col gap-4">
      <Callout
        tone="success"
        title={text('walkInSaved', { name: entry.patient.displayName, doctor })}
      >
        {text(printed ? 'walkInPrinted' : 'walkInNotPrinted')}
      </Callout>
      <div className="flex flex-col items-center gap-1 rounded-card border border-border-default p-4">
        <span className="text-caption text-text-muted">{text('walkInNumberLabel')}</span>
        <b className="text-display-sm tabular-nums">{ticket.ticketNumber}</b>
        <span className="text-data text-text-muted">
          {room === null
            ? text('walkInSavedLineNoRoom', { doctor, ahead, time })
            : text('walkInSavedLine', { doctor, room, ahead, time })}
        </span>
      </div>
      <DescriptionList
        aria-label={text('walkInPatient')}
        sections={[
          {
            id: 'w',
            rows: [
              { id: 'p', label: text('walkInPatient'), value: entry.patient.displayName },
              {
                id: 'f',
                label: text('walkInFileLabel'),
                value: String(result.patient.fileNumber),
              },
              { id: 't', label: text('walkInTypeLabel'), value: entry.type.name },
              {
                id: 's',
                label: text('walkInSourceLabel'),
                badge: { label: text('walkInSource'), tone: 'outline' },
              },
            ],
          },
        ]}
      />
      <div className="flex justify-center">
        <TicketView ticket={ticket} timeZone={timeZone} />
      </div>
    </div>
  );
}
