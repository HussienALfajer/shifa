// Reprint a ticket (spec A-05 criterion 15; slice A-05-07; contract row "Reprint a ticket"):
// `queue.manage` over the appointment as every queue write (403 out of the branch; a doctor their
// own, another doctor's 404), not in a support session (it writes its audit row). Allowed while
// the patient waits or is in the room, else 409 `not_waiting`; an appointment of another day
// answers 404. The same link as the first print (the token is derived; its row is recorded if
// missing), marked as a copy. One audit row `queue.ticket_reprinted` with the ticket number,
// never the token.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Ticket } from '@shifa/contracts';
import { auditEvent } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { findAppointment } from '../appointments/index.ts';
import { TicketLinks } from '../identity/index.ts';
import { todayIn } from '../scheduling/index.ts';
import { assertManage, type Who } from './access.ts';
import { answerOf } from './command.ts';
import { branchZone, occurrenceOfRow } from './day.ts';
import { buildTicket, mintTicket } from './tickets.ts';

@Injectable()
export class TicketsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(TicketLinks) private readonly links: TicketLinks,
  ) {}

  reprint(who: Who, appointmentId: string, requestId: string): Promise<Ticket> {
    return this.tenants.run(who.scope, async (tx) => {
      const row = await findAppointment(tx, appointmentId);
      if (!row) throw new NotFoundException();
      const reach = await assertManage(tx, who, row.branchId, row.memberId, row.patientId);
      if (row.status !== 'waiting' && row.status !== 'in_room') {
        throw new ApiError(409, 'not_waiting');
      }
      const zone = await branchZone(tx, row.branchId);
      const occurrence = await occurrenceOfRow(tx, who.scope.tenantId, row, zone);
      if (occurrence.date !== todayIn(zone, this.clock)) throw new NotFoundException();
      const now = this.clock.now();
      const answer = await answerOf(tx, who.scope.tenantId, reach, row, occurrence, now);
      const tenantId = who.scope.tenantId;
      const token = await mintTicket(tx, this.links, tenantId, row.id, occurrence, zone, now);
      const ticket = await buildTicket(tx, this.links, {
        tenantId,
        branchId: row.branchId,
        token,
        ...answer,
        now,
        copy: true,
      });
      await tx.insert(auditEvent).values({
        tenantId,
        actorId: who.scope.userId,
        targetId: row.id,
        event: 'queue.ticket_reprinted',
        requestId,
        data: { ticketNumber: ticket.ticketNumber },
      });
      return ticket;
    });
  }
}
