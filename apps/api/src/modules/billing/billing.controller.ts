// The billing setup routes of slice A-06-02 (spec A-06 criteria 1–4, 32, 52; the screen contract's
// rows «إعدادات الفوترة» and `BillingContext`): the clinic's billing settings
// (`billing.setup.manage`: the owner saves, a support session reads) and the branch's context
// (`billing.view`). Every handler takes the scope the guard checked.
import { Body, Controller, Get, HttpCode, Inject, Post, Put, Query } from '@nestjs/common';
import {
  type BillingContext,
  type BillingSettings,
  billingBaseChange,
  billingContext,
  billingSettings,
  billingSettingsUpdate,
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
import { BillingSettingsService } from './settings.service.ts';

@Controller('billing')
export class BillingController {
  constructor(
    @Inject(BillingSettingsService) private readonly settings: BillingSettingsService,
    @Inject(BillingContextService) private readonly context: BillingContextService,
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
}
