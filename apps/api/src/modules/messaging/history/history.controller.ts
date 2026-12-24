// The chart's messages and the text of one (slice A-09-04), with `messages.view`; the appointment's
// are the appointments module's. Both reads are audited as a read of the chart.
import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import {
  type MessageHistory,
  type MessageText,
  messagingText,
  patientsMessages,
  type RequestParams,
  type RequestQuery,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../../access/index.ts';
import { Contract } from '../../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../../platform/request-meta.ts';
import { MessageHistoryService } from './history.service.ts';

@Controller()
export class MessageHistoryController {
  constructor(
    @Inject(MessageHistoryService) private readonly history: MessageHistoryService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('messages.view')
  @Contract(patientsMessages)
  @Get('patients/:id/messages')
  ofChart(
    @Param() params: RequestParams<typeof patientsMessages>,
    @Query() query: RequestQuery<typeof patientsMessages>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<MessageHistory> {
    const who = { scope, principal, permissions: this.permissions };
    return this.history.ofChart(who, params.id, query.cursor, request.requestId);
  }

  @RequirePermission('messages.view')
  @Contract(messagingText)
  @Get('messaging/messages/:id/text')
  text(
    @Param() params: RequestParams<typeof messagingText>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<MessageText> {
    const who = { scope, principal, permissions: this.permissions };
    return this.history.text(who, params.id, request.requestId);
  }
}
