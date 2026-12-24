// The queue's routes of slice A-05-04 (spec A-05 criteria 2, 9–12, 33–35, 43; the screen contract's
// rows «التالي», Undo «التالي», Recall, Call a patient now, Back to waiting, Reopen, Delay, Room for
// the day and «دوري»): the calls carry `queue.call`, the delay and the room `queue.manage`. The
// services decide the branch, a doctor's own queue and the device; every handler takes the scope
// the guard checked.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type DelayAudience,
  type QueueCallResult,
  type QueueCardResult,
  type QueueDelayResult,
  type QueueMine,
  type QueueMoveResult,
  type QueueRecallResult,
  queueBackToWaiting,
  queueCallEntry,
  queueCallUndo,
  queueDelayAudience,
  queueDelayClear,
  queueDelaySet,
  queueMine,
  queueNext,
  queueRecall,
  queueReopen,
  queueRoomSet,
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
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import type { Who } from './access.ts';
import { QueueCallsService } from './calls.service.ts';
import { QueueDayService } from './day-queue.service.ts';

@Controller('queue')
export class QueueCallsController {
  constructor(
    @Inject(QueueCallsService) private readonly calls: QueueCallsService,
    @Inject(QueueDayService) private readonly day: QueueDayService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal): Who {
    return { scope, permissions: this.permissions, principal };
  }

  @RequirePermission('queue.call')
  @Contract(queueMine)
  @Get('mine')
  mine(
    @Query() query: RequestQuery<typeof queueMine>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<QueueMine> {
    return this.day.mine(this.#who(scope, principal), query.branchId);
  }

  @RequirePermission('queue.call')
  @Contract(queueNext)
  @HttpCode(200)
  @Post(':queueId/next')
  next(
    @Param() params: RequestParams<typeof queueNext>,
    @Body() body: RequestBody<typeof queueNext>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueCallResult> {
    return this.calls.next(this.#who(scope, principal), params.queueId, body, request.requestId);
  }

  @RequirePermission('queue.call')
  @Contract(queueRecall)
  @HttpCode(200)
  @Post(':queueId/recall')
  recall(
    @Param() params: RequestParams<typeof queueRecall>,
    @Body() body: RequestBody<typeof queueRecall>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueRecallResult> {
    return this.calls.recall(this.#who(scope, principal), params.queueId, body, request.requestId);
  }

  @RequirePermission('queue.call')
  @Contract(queueCallUndo)
  @HttpCode(200)
  @Post('calls/:callId/undo')
  undo(
    @Param() params: RequestParams<typeof queueCallUndo>,
    @Body() body: RequestBody<typeof queueCallUndo>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueCardResult> {
    return this.calls.undo(this.#who(scope, principal), params.callId, body, request.requestId);
  }

  @RequirePermission('queue.call')
  @Contract(queueCallEntry)
  @HttpCode(200)
  @Post('entries/:appointmentId/call')
  callEntry(
    @Param() params: RequestParams<typeof queueCallEntry>,
    @Body() body: RequestBody<typeof queueCallEntry>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueCallResult> {
    return this.calls.callEntry(
      this.#who(scope, principal),
      params.appointmentId,
      body,
      request.requestId,
    );
  }

  @RequirePermission('queue.call')
  @Contract(queueBackToWaiting)
  @HttpCode(200)
  @Post('entries/:appointmentId/back-to-waiting')
  backToWaiting(
    @Param() params: RequestParams<typeof queueBackToWaiting>,
    @Body() body: RequestBody<typeof queueBackToWaiting>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueMoveResult> {
    return this.calls.backToWaiting(
      this.#who(scope, principal),
      params.appointmentId,
      body,
      request.requestId,
    );
  }

  @RequirePermission('queue.call')
  @Contract(queueReopen)
  @HttpCode(200)
  @Post('entries/:appointmentId/reopen')
  reopen(
    @Param() params: RequestParams<typeof queueReopen>,
    @Body() body: RequestBody<typeof queueReopen>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueMoveResult> {
    return this.calls.reopen(
      this.#who(scope, principal),
      params.appointmentId,
      body,
      request.requestId,
    );
  }

  @RequirePermission('queue.manage')
  @Contract(queueDelaySet)
  @Put(':queueId/delay')
  setDelay(
    @Param() params: RequestParams<typeof queueDelaySet>,
    @Body() body: RequestBody<typeof queueDelaySet>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueDelayResult> {
    return this.day.setDelay(this.#who(scope, principal), params.queueId, body, request.requestId);
  }

  @RequirePermission('queue.manage')
  @Contract(queueDelayClear)
  @Delete(':queueId/delay')
  clearDelay(
    @Param() params: RequestParams<typeof queueDelayClear>,
    @Body() body: RequestBody<typeof queueDelayClear>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueDelayResult> {
    return this.day.clearDelay(
      this.#who(scope, principal),
      params.queueId,
      body,
      request.requestId,
    );
  }

  @RequirePermission('queue.manage')
  @Contract(queueDelayAudience)
  @HttpCode(200)
  @Post(':queueId/delay/audience')
  delayAudience(
    @Param() params: RequestParams<typeof queueDelayAudience>,
    @Body() body: RequestBody<typeof queueDelayAudience>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DelayAudience> {
    return this.day.audience(this.#who(scope, principal), params.queueId, body.minutes);
  }

  @RequirePermission('queue.manage')
  @Contract(queueRoomSet)
  @Put(':queueId/room')
  setRoom(
    @Param() params: RequestParams<typeof queueRoomSet>,
    @Body() body: RequestBody<typeof queueRoomSet>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<QueueCardResult> {
    return this.day.setRoom(this.#who(scope, principal), params.queueId, body, request.requestId);
  }
}
