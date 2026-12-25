// What stands above the calendar (slice A-04-07 part 4): the appointments to move, and a closed day.
import type { Schemas } from '@shifa/api-client-ts';
import { Callout } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { reasonWord } from '../needs-moving/words.ts';
import { useAppointmentText } from '../text.ts';

export function NeedsMovingNotice({ count }: { count: number }) {
  const text = useAppointmentText();
  if (count === 0) return null;
  return (
    <Link to="/appointments/needs-moving" className="no-underline">
      <Callout tone="warning" icon="warning" title={text('navNeedsMovingCount', { count })}>
        {text('calNeedsText')}
      </Callout>
    </Link>
  );
}

export function ClosedNotice({ closed }: { closed: Schemas['CalendarDay']['closure'] }) {
  const text = useAppointmentText();
  if (closed === null) return null;
  return (
    <Callout
      tone="info"
      icon="calendar"
      title={
        closed.reason === null
          ? text('closureTitle')
          : text('closureTitleReason', { reason: reasonWord(text, closed.reason) ?? '' })
      }
    >
      {text('closureText')}
    </Callout>
  );
}
