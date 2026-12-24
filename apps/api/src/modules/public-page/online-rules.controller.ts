// «الحجز عبر الإنترنت» (spec A-11a; slice A-11a-02): the rules of a branch's doctors. The branch
// comes from the query or the schedule, so each use case checks where the member may.
import { Body, Controller, Get, Inject, Param, Put, Query } from '@nestjs/common';
import {
  type OnlineCount,
  type OnlineRule,
  type OnlineRuleList,
  type OnlineType,
  onlineRuleCount,
  onlineRuleSave,
  onlineRulesList,
  onlineTypeBring,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { OnlineRulesService } from './online-rules.service.ts';

@Controller('booking')
export class OnlineRulesController {
  constructor(@Inject(OnlineRulesService) private readonly rules: OnlineRulesService) {}

  @RequirePermission('booking.online.manage')
  @Contract(onlineRulesList)
  @Get('online-rules')
  list(
    @Query() query: RequestQuery<typeof onlineRulesList>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<OnlineRuleList> {
    return this.rules.list(scope, principal, query.branchId);
  }

  @RequirePermission('booking.online.manage')
  @Contract(onlineRuleSave)
  @Put('online-rules/:scheduleId')
  save(
    @Param() params: RequestParams<typeof onlineRuleSave>,
    @Body() body: RequestBody<typeof onlineRuleSave>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<OnlineRule> {
    return this.rules.save(scope, principal, params.scheduleId, body, request.requestId);
  }

  @RequirePermission('booking.online.manage')
  @Contract(onlineRuleCount)
  @Get('online-rules/:scheduleId/online-count')
  count(
    @Param() params: RequestParams<typeof onlineRuleCount>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<OnlineCount> {
    return this.rules.count(scope, principal, params.scheduleId);
  }

  @RequirePermission('booking.online.manage')
  @Contract(onlineTypeBring)
  @Put('types/:typeId/bring')
  bring(
    @Param() params: RequestParams<typeof onlineTypeBring>,
    @Body() body: RequestBody<typeof onlineTypeBring>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<OnlineType> {
    return this.rules.bring(scope, principal, params.typeId, body, request.requestId);
  }
}
