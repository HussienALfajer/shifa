// «الرسائل» of one appointment (slice A-09-04): how each stands with `messages.view`, and sending
// one again with `messages.send`.
import { Body, Controller, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import {
  appointmentsMessages,
  appointmentsSendMessage,
  type MessageHistory,
  type MessageSentAgain,
  type RequestBody,
  type RequestParams,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { AppointmentMessagesService } from './appointment-messages.service.ts';

@Controller('appointments')
export class AppointmentMessagesController {
  constructor(
    @Inject(AppointmentMessagesService) private readonly messages: AppointmentMessagesService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('messages.view')
  @Contract(appointmentsMessages)
  @Get(':id/messages')
  list(
    @Param() params: RequestParams<typeof appointmentsMessages>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<MessageHistory> {
    const who = { scope, principal, permissions: this.permissions };
    return this.messages.list(who, params.id, request.requestId);
  }

  @RequirePermission('messages.send')
  @Contract(appointmentsSendMessage)
  @HttpCode(200)
  @Post(':id/messages')
  send(
    @Param() params: RequestParams<typeof appointmentsSendMessage>,
    @Body() body: RequestBody<typeof appointmentsSendMessage>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<MessageSentAgain> {
    const who = { scope, principal, permissions: this.permissions };
    return this.messages.send(who, params.id, body, request.requestId);
  }
}
