// The routes of «رسائل بانتظار الإرسال» and «متابعات لم تُحجز» (slice A-09-04), all with
// `messages.send` in the row's branch. A support session reads states and changes nothing.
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
  type FollowUpList,
  type FollowUpsReminded,
  messagingFollowUps,
  messagingFollowUpsRemind,
  messagingTaskDismiss,
  messagingTaskDone,
  messagingTaskRelease,
  messagingTaskReopen,
  messagingTasks,
  messagingTasksCount,
  messagingTaskTake,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type Task,
  type TaskCount,
  type TaskList,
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
import { FollowUpRemindersService } from './follow-ups.service.ts';
import { TasksService } from './tasks.service.ts';

@Controller('messaging')
export class MessagingTasksController {
  constructor(
    @Inject(TasksService) private readonly tasks: TasksService,
    @Inject(FollowUpRemindersService) private readonly followUps: FollowUpRemindersService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal) {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('messages.send')
  @Contract(messagingTasks)
  @Get('tasks')
  list(
    @Query() query: RequestQuery<typeof messagingTasks>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskList> {
    return this.tasks.list(this.#who(scope, principal), query);
  }

  @RequirePermission('messages.send')
  @Contract(messagingTasksCount)
  @Get('tasks/count')
  count(
    @Query() query: RequestQuery<typeof messagingTasksCount>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TaskCount> {
    return this.tasks.count(this.#who(scope, principal), query.branchId);
  }

  @RequirePermission('messages.send')
  @Contract(messagingTaskTake)
  @Put('tasks/:id/taken')
  take(
    @Param() params: RequestParams<typeof messagingTaskTake>,
    @Body() body: RequestBody<typeof messagingTaskTake>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Task> {
    return this.tasks.take(this.#who(scope, principal), params.id, body);
  }

  @RequirePermission('messages.send')
  @Contract(messagingTaskRelease)
  @Delete('tasks/:id/taken')
  release(
    @Param() params: RequestParams<typeof messagingTaskRelease>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Task> {
    return this.tasks.release(this.#who(scope, principal), params.id);
  }

  @RequirePermission('messages.send')
  @Contract(messagingTaskDone)
  @HttpCode(200)
  @Post('tasks/:id/done')
  done(
    @Param() params: RequestParams<typeof messagingTaskDone>,
    @Body() body: RequestBody<typeof messagingTaskDone>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Task> {
    return this.tasks.done(this.#who(scope, principal), params.id, body);
  }

  @RequirePermission('messages.send')
  @Contract(messagingTaskDismiss)
  @HttpCode(200)
  @Post('tasks/:id/dismiss')
  dismiss(
    @Param() params: RequestParams<typeof messagingTaskDismiss>,
    @Body() body: RequestBody<typeof messagingTaskDismiss>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Task> {
    return this.tasks.dismiss(this.#who(scope, principal), params.id, body);
  }

  @RequirePermission('messages.send')
  @Contract(messagingTaskReopen)
  @HttpCode(200)
  @Post('tasks/:id/reopen')
  reopen(
    @Param() params: RequestParams<typeof messagingTaskReopen>,
    @Body() body: RequestBody<typeof messagingTaskReopen>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Task> {
    return this.tasks.reopen(this.#who(scope, principal), params.id, body);
  }

  @RequirePermission('messages.send')
  @Contract(messagingFollowUps)
  @Get('follow-ups')
  unbooked(
    @Query() query: RequestQuery<typeof messagingFollowUps>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<FollowUpList> {
    return this.followUps.list(this.#who(scope, principal), query);
  }

  @RequirePermission('messages.send')
  @Contract(messagingFollowUpsRemind)
  @HttpCode(200)
  @Post('follow-ups/remind')
  remind(
    @Body() body: RequestBody<typeof messagingFollowUpsRemind>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<FollowUpsReminded> {
    return this.followUps.remind(this.#who(scope, principal), body, request.requestId);
  }
}
