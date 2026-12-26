// The cash session routes of slice A-06-05 (spec A-06 criteria 22–26, 46, 49; contract rows
// «صندوقي», «الصناديق», the Z report): the own session (`billing.cash.session`), accounts' side
// (`billing.cash.approve`) and the Z report (`billing.view` at the guard; the own session or an
// approver in its branch in the service). The branch is checked again in the services (the
// session's own branch); every handler takes the scope the guard checked.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query } from '@nestjs/common';
import {
  billingSessionApprove,
  billingSessionCount,
  billingSessionDay,
  billingSessionExpense,
  billingSessionFloatAdjustment,
  billingSessionMine,
  billingSessionOpen,
  billingSessionRecount,
  billingSessionRemind,
  billingSessionSafeDeposit,
  billingSessionsWaiting,
  billingSessionZReport,
  type MySession,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type Session,
  type SessionDay,
  type SessionExpenseResult,
  type WaitingSessions,
  type ZReport,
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
import type { Who } from './session-access.ts';
import { BillingSessionCloseService } from './session-close.service.ts';
import { BillingSessionDayService } from './session-day.service.ts';
import { BillingSessionsService } from './sessions.service.ts';

@Controller('billing/sessions')
export class BillingSessionsController {
  constructor(
    @Inject(BillingSessionsService) private readonly sessions: BillingSessionsService,
    @Inject(BillingSessionCloseService) private readonly close: BillingSessionCloseService,
    @Inject(BillingSessionDayService) private readonly days: BillingSessionDayService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal): Who {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('billing.cash.session')
  @Contract(billingSessionMine)
  @Get('mine')
  mine(
    @Query() query: RequestQuery<typeof billingSessionMine>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<MySession> {
    return this.sessions.mine(this.#who(scope, principal), query.branchId);
  }

  @RequirePermission('billing.cash.approve')
  @Contract(billingSessionDay)
  @Get()
  day(
    @Query() query: RequestQuery<typeof billingSessionDay>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SessionDay> {
    return this.days.day(this.#who(scope, principal), query.branchId, query.date);
  }

  @RequirePermission('billing.cash.approve')
  @Contract(billingSessionsWaiting)
  @Get('waiting')
  waiting(
    @Query() query: RequestQuery<typeof billingSessionsWaiting>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<WaitingSessions> {
    return this.days.waiting(this.#who(scope, principal), query.branchId);
  }

  @RequirePermission('billing.cash.session')
  @Contract(billingSessionOpen)
  @Post()
  open(
    @Body() body: RequestBody<typeof billingSessionOpen>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Session> {
    return this.sessions.open(this.#who(scope, principal), body, request.requestId);
  }

  @RequirePermission('billing.cash.session')
  @Contract(billingSessionExpense)
  @Post(':id/expenses')
  expense(
    @Param() params: RequestParams<typeof billingSessionExpense>,
    @Body() body: RequestBody<typeof billingSessionExpense>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<SessionExpenseResult> {
    return this.sessions.expense(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('billing.cash.session')
  @Contract(billingSessionSafeDeposit)
  @Post(':id/safe-deposits')
  safeDeposit(
    @Param() params: RequestParams<typeof billingSessionSafeDeposit>,
    @Body() body: RequestBody<typeof billingSessionSafeDeposit>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Session> {
    return this.sessions.safeDeposit(this.#who(scope, principal), params.id, body);
  }

  @RequirePermission('billing.cash.session')
  @Contract(billingSessionFloatAdjustment)
  @Post(':id/float-adjustments')
  floatAdjustment(
    @Param() params: RequestParams<typeof billingSessionFloatAdjustment>,
    @Body() body: RequestBody<typeof billingSessionFloatAdjustment>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Session> {
    return this.sessions.floatAdjustment(this.#who(scope, principal), params.id, body);
  }

  @RequirePermission('billing.cash.session')
  @Contract(billingSessionCount)
  @HttpCode(200)
  @Post(':id/count')
  count(
    @Param() params: RequestParams<typeof billingSessionCount>,
    @Body() body: RequestBody<typeof billingSessionCount>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Session> {
    return this.close.count(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('billing.cash.approve')
  @Contract(billingSessionApprove)
  @HttpCode(200)
  @Post(':id/approve')
  approve(
    @Param() params: RequestParams<typeof billingSessionApprove>,
    @Body() body: RequestBody<typeof billingSessionApprove>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Session> {
    return this.close.approve(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('billing.cash.approve')
  @Contract(billingSessionRecount)
  @HttpCode(200)
  @Post(':id/recount')
  recount(
    @Param() params: RequestParams<typeof billingSessionRecount>,
    @Body() body: RequestBody<typeof billingSessionRecount>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Session> {
    return this.close.recount(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('billing.cash.approve')
  @Contract(billingSessionRemind)
  @HttpCode(202)
  @Post(':id/remind')
  remind(
    @Param() params: RequestParams<typeof billingSessionRemind>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<null> {
    return this.days.remind(this.#who(scope, principal), params.id);
  }

  @RequirePermission('billing.view')
  @Contract(billingSessionZReport)
  @Get(':id/z-report')
  zReport(
    @Param() params: RequestParams<typeof billingSessionZReport>,
    @Query() query: RequestQuery<typeof billingSessionZReport>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ZReport> {
    return this.days.zReport(this.#who(scope, principal), params.id, query.width);
  }
}
