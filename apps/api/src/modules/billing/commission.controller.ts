// Doctors' commission rules (slice A-06-07; spec A-06 criteria 29, 53): `billing.setup.manage`,
// the owner's (support reads through the synthesised owner's grants, as every setup page).
import { Body, Controller, Get, HttpCode, Inject, Post } from '@nestjs/common';
import {
  billingCommissionRuleCreate,
  billingCommissionRules,
  type CommissionDoctor,
  type CommissionRules,
  type RequestBody,
} from '@shifa/contracts';
import { CurrentScope, type RequestScope, RequirePermission } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { BillingCommissionService } from './commission.service.ts';

@Controller('billing/commission-rules')
export class BillingCommissionController {
  constructor(
    @Inject(BillingCommissionService) private readonly commission: BillingCommissionService,
  ) {}

  @RequirePermission('billing.setup.manage')
  @Contract(billingCommissionRules)
  @Get()
  list(@CurrentScope() scope: RequestScope): Promise<CommissionRules> {
    return this.commission.list(scope);
  }

  @RequirePermission('billing.setup.manage')
  @Contract(billingCommissionRuleCreate)
  @Post()
  @HttpCode(201)
  set(
    @Body() body: RequestBody<typeof billingCommissionRuleCreate>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<CommissionDoctor> {
    return this.commission.set(scope, body, request.requestId);
  }
}
