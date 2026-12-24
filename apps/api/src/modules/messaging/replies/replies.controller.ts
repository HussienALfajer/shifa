// The routes of «ردود تحتاجك» (slice A-09-04), with `messages.send` in the reply's branch.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query } from '@nestjs/common';
import {
  messagingReplies,
  messagingReplyKeep,
  messagingReplySeen,
  type Reply,
  type ReplyList,
  type RequestBody,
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
import { RepliesService } from './replies.service.ts';

@Controller('messaging/replies')
export class RepliesController {
  constructor(
    @Inject(RepliesService) private readonly replies: RepliesService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal) {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('messages.send')
  @Contract(messagingReplies)
  @Get()
  list(
    @Query() query: RequestQuery<typeof messagingReplies>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ReplyList> {
    return this.replies.list(this.#who(scope, principal), query.branchId);
  }

  @RequirePermission('messages.send')
  @Contract(messagingReplyKeep)
  @HttpCode(200)
  @Post(':id/keep')
  keep(
    @Param() params: RequestParams<typeof messagingReplyKeep>,
    @Body() body: RequestBody<typeof messagingReplyKeep>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Reply> {
    return this.replies.keep(this.#who(scope, principal), params.id, body.commandId);
  }

  @RequirePermission('messages.send')
  @Contract(messagingReplySeen)
  @HttpCode(200)
  @Post(':id/seen')
  seen(
    @Param() params: RequestParams<typeof messagingReplySeen>,
    @Body() body: RequestBody<typeof messagingReplySeen>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Reply> {
    return this.replies.seen(this.#who(scope, principal), params.id, body.commandId);
  }
}
