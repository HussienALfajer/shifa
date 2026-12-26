// `/commissions` (slice A-12-03; screen contract «كشوف الأطباء», «كشفي»): the clinic's statements
// (`commissions.view`), their approval and the live switch (`commissions.approve`), payments
// (`commissions.pay`), and a doctor's own (`commissions.own`), which name no member at all.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, Query } from '@nestjs/common';
import {
  type LiveStatement,
  type MyStatements,
  myStatementRead,
  myStatements,
  type PayoutPreview,
  payoutCreate,
  payoutPreview,
  payoutReverse,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type Statement,
  type StatementList,
  statementApprove,
  statementLive,
  statementRead,
  statementsList,
  statementsWaiting,
  type WaitingStatements,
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
import { PayoutsService } from './payouts.service.ts';
import type { Who } from './report-scope.ts';
import { StatementsService } from './statements.service.ts';

@Controller('commissions')
export class StatementsController {
  constructor(
    @Inject(StatementsService) private readonly statements: StatementsService,
    @Inject(PayoutsService) private readonly payouts: PayoutsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal): Who {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('commissions.view')
  @Contract(statementsList)
  @Get('statements')
  list(
    @Query() query: RequestQuery<typeof statementsList>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StatementList> {
    return this.statements.list(this.#who(scope, principal), query.month);
  }

  @RequirePermission('commissions.view')
  @Contract(statementsWaiting)
  @Get('statements/waiting')
  waiting(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<WaitingStatements> {
    return this.statements.waiting(this.#who(scope, principal));
  }

  @RequirePermission('commissions.view')
  @Contract(statementRead)
  @Get('statements/:memberId/:month')
  read(
    @Param() { memberId, month }: RequestParams<typeof statementRead>,
    @Query() query: RequestQuery<typeof statementRead>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Statement> {
    return this.statements.read(this.#who(scope, principal), memberId, month, query);
  }

  @RequirePermission('commissions.approve')
  @Contract(statementApprove)
  @Post('statements/:memberId/:month/approve')
  @HttpCode(200)
  approve(
    @Param() { memberId, month }: RequestParams<typeof statementApprove>,
    @Body() body: RequestBody<typeof statementApprove>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Statement> {
    return this.statements.approve(
      this.#who(scope, principal),
      memberId,
      month,
      body,
      request.requestId,
    );
  }

  @RequirePermission('commissions.pay')
  @Contract(payoutPreview)
  @Post('statements/:memberId/:month/payouts/preview')
  @HttpCode(200)
  preview(
    @Param() { memberId, month }: RequestParams<typeof payoutPreview>,
    @Body() body: RequestBody<typeof payoutPreview>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<PayoutPreview> {
    return this.payouts.preview(this.#who(scope, principal), memberId, month, body);
  }

  @RequirePermission('commissions.pay')
  @Contract(payoutCreate)
  @Post('statements/:memberId/:month/payouts')
  @HttpCode(201)
  pay(
    @Param() { memberId, month }: RequestParams<typeof payoutCreate>,
    @Body() body: RequestBody<typeof payoutCreate>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Statement> {
    return this.payouts.pay(this.#who(scope, principal), memberId, month, body, request.requestId);
  }

  @RequirePermission('commissions.pay')
  @Contract(payoutReverse)
  @Post('payouts/:id/reverse')
  @HttpCode(201)
  reverse(
    @Param() { id }: RequestParams<typeof payoutReverse>,
    @Body() body: RequestBody<typeof payoutReverse>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Statement> {
    return this.payouts.reverse(this.#who(scope, principal), id, body, request.requestId);
  }

  @RequirePermission('commissions.approve')
  @Contract(statementLive)
  @Put('live/:memberId')
  live(
    @Param() { memberId }: RequestParams<typeof statementLive>,
    @Body() body: RequestBody<typeof statementLive>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<LiveStatement> {
    return this.statements.live(this.#who(scope, principal), memberId, body.on, request.requestId);
  }

  @RequirePermission('commissions.own')
  @Contract(myStatements)
  @Get('mine')
  mine(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<MyStatements> {
    return this.statements.mine(this.#who(scope, principal));
  }

  @RequirePermission('commissions.own')
  @Contract(myStatementRead)
  @Get('mine/:month')
  myMonth(
    @Param() { month }: RequestParams<typeof myStatementRead>,
    @Query() query: RequestQuery<typeof myStatementRead>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Statement> {
    return this.statements.myMonth(this.#who(scope, principal), month, query);
  }
}
