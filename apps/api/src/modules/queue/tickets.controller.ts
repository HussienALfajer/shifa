// The ticket's route of slice A-05-07 (spec A-05 criterion 15; contract row "Reprint a ticket"):
// a reprint of a waiting patient's ticket (`queue.manage`; not in a support session, which may
// not print a patient's link). The service decides the branch, a doctor's own and the day.
import { Controller, Get, Inject, Param } from '@nestjs/common';
import { queueTicket, type RequestParams, type Ticket } from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  NotInSupportSession,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { TicketsService } from './tickets.service.ts';

@Controller('queue/entries')
export class QueueTicketsController {
  constructor(
    @Inject(TicketsService) private readonly tickets: TicketsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('queue.manage')
  @NotInSupportSession()
  @Contract(queueTicket)
  @Get(':appointmentId/ticket')
  reprint(
    @Param() params: RequestParams<typeof queueTicket>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Ticket> {
    const who = { scope, permissions: this.permissions, principal };
    return this.tickets.reprint(who, params.appointmentId, request.requestId);
  }
}
