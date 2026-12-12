// The billing setup routes of slice A-06-02 (spec A-06 criteria 1–4, 32, 52; the screen contract's
// rows «إعدادات الفوترة» and `BillingContext`): the clinic's billing settings
// (`billing.setup.manage`: the owner saves, a support session reads) and the branch's context
// (`billing.view`); the exchange rates of slice A-06-03 (criteria 5–8, 34, 50: the rates in force
// with `billing.view`, the history and entry with `billing.rates.manage`). Every handler takes the
// scope the guard checked.
import { Body, Controller, Get, HttpCode, Inject, Post, Put, Query } from '@nestjs/common';
import {
  type BillingContext,
  type BillingSettings,
  billingBaseChange,
  billingContext,
  billingRateEnter,
  billingRateHistory,
  billingRatesNow,
  billingSettings,
  billingSettingsUpdate,
  type EnterRateResult,
  type RateHistory,
  type RatesNow,
  type RequestBody,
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
import { BillingContextService } from './context.service.ts';
import { BillingRatesService } from './rates.service.ts';
import { BillingSettingsService } from './settings.service.ts';

@Controller('billing')
export class BillingController {
  constructor(
    @Inject(BillingSettingsService) private readonly settings: BillingSettingsService,
    @Inject(BillingContextService) private readonly context: BillingContextService,
    @Inject(BillingRatesService) private readonly rates: BillingRatesService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('billing.setup.manage')
  @Contract(billingSettings)
  @Get('settings')
  read(@CurrentScope() scope: RequestScope): Promise<BillingSettings> {
    return this.settings.read(scope);
  }

  @RequirePermission('billing.setup.manage')
  @Contract(billingSettingsUpdate)
  @Put('settings')
  update(
    @Body() body: RequestBody<typeof billingSettingsUpdate>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<BillingSettings> {
    return this.settings.update(scope, body, request.requestId);
  }

  @RequirePermission('billing.setup.manage')
  @Contract(billingBaseChange)
  @HttpCode(200)
  @Post('settings/base')
  changeBase(
    @Body() body: RequestBody<typeof billingBaseChange>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<BillingSettings> {
    return this.settings.changeBase(scope, body, request.requestId);
  }

  @RequirePermission('billing.view')
  @Contract(billingContext)
  @Get('context')
  readContext(
    @Query() query: RequestQuery<typeof billingContext>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<BillingContext> {
    return this.context.read({ scope, permissions: this.permissions, principal }, query.branchId);
  }

  @RequirePermission('billing.view')
  @Contract(billingRatesNow)
  @Get('rates/now')
  ratesNow(
    @Query() query: RequestQuery<typeof billingRatesNow>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<RatesNow> {
    return this.rates.now({ scope, permissions: this.permissions, principal }, query.branchId);
  }

  @RequirePermission('billing.rates.manage')
  @Contract(billingRateHistory)
  @Get('rates')
  rateHistory(
    @Query() query: RequestQuery<typeof billingRateHistory>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<RateHistory> {
    return this.rates.history({ scope, permissions: this.permissions, principal }, query);
  }

  @RequirePermission('billing.rates.manage')
  @Contract(billingRateEnter)
  @Post('rates')
  enterRate(
    @Body() body: RequestBody<typeof billingRateEnter>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<EnterRateResult> {
    return this.rates.enter(
      { scope, permissions: this.permissions, principal },
      body,
      request.requestId,
    );
  }
}
