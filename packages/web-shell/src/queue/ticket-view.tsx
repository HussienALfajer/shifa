// A queue ticket on screen (A-05-07's ticket, `@shifa/ui` Ticket): the preview in the ticket
// dialog after «حضر» and in the walk-in's saved state (slice A-05-14); times in the branch's zone.
import { Ticket } from '@shifa/ui';
import { wallClock } from '../appointments/time.ts';
import { paperInvite } from '../messaging/paper-invite.ts';
import type { PrintTicket } from '../offline/ticket.ts';

export function TicketView({ ticket, timeZone }: { ticket: PrintTicket; timeZone: string }) {
  return (
    <Ticket
      width={Number(ticket.width) === 58 ? 58 : 80}
      variant={ticket.provisional ? 'provisional' : ticket.copy ? 'copy' : 'normal'}
      clinic={ticket.clinicName}
      branch={ticket.branchName}
      number={ticket.ticketNumber}
      label={ticket.label}
      ahead={ticket.ahead ?? 0}
      eta={ticket.expectedAt ? wallClock(ticket.expectedAt, timeZone) : '—'}
      url={ticket.url}
      printedAt={wallClock(ticket.printedAt, timeZone)}
      optIn={paperInvite(ticket.optIn)}
    />
  );
}
