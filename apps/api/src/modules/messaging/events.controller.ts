// «رسائل المرضى» (slice A-09-03; the screen contract's rows of that page): the owner's switches and
// wordings, all with `messages.setup.manage`. A support session reads them and changes nothing.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import {
  type MessageWordings,
  type MessagingEvents,
  messagingEventSwitch,
  messagingEvents,
  messagingWordings,
  messagingWordingsRestore,
  messagingWordingsSave,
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
import { MessagingEventsService } from './events.service.ts';

@Controller('messaging/events')
export class MessagingEventsController {
  constructor(
    @Inject(MessagingEventsService) private readonly service: MessagingEventsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #billing(principal: Principal): boolean {
    return this.permissions.holds(principal, 'billing.view');
  }

  @RequirePermission('messages.setup.manage')
  @Contract(messagingEvents)
  @Get()
  list(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<MessagingEvents> {
    return this.service.events(scope, this.#billing(principal));
  }

  @RequirePermission('messages.setup.manage')
  @Contract(messagingEventSwitch)
  @Put(':event')
  switch(
    @Param() params: RequestParams<typeof messagingEventSwitch>,
    @Body() body: RequestBody<typeof messagingEventSwitch>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<MessagingEvents> {
    return this.service.switch(scope, {
      event: params.event,
      input: body,
      billing: this.#billing(principal),
      requestId: request.requestId,
    });
  }

  @RequirePermission('messages.setup.manage')
  @Contract(messagingWordings)
  @Get(':event/wordings')
  wordings(
    @Param() params: RequestParams<typeof messagingWordings>,
    @CurrentScope() scope: RequestScope,
  ): Promise<MessageWordings> {
    return this.service.wordings(scope, params.event);
  }

  @RequirePermission('messages.setup.manage')
  @Contract(messagingWordingsSave)
  @Put(':event/wordings')
  save(
    @Param() params: RequestParams<typeof messagingWordingsSave>,
    @Body() body: RequestBody<typeof messagingWordingsSave>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<MessageWordings> {
    return this.service.save(scope, params.event, body, request.requestId);
  }

  @RequirePermission('messages.setup.manage')
  @Contract(messagingWordingsRestore)
  @HttpCode(200)
  @Post(':event/wordings/restore')
  restore(
    @Param() params: RequestParams<typeof messagingWordingsRestore>,
    @Body() body: RequestBody<typeof messagingWordingsRestore>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<MessageWordings> {
    return this.service.restore(scope, params.event, body, request.requestId);
  }
}
