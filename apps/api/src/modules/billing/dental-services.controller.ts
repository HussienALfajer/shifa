// The routes of the price list's dental treatments (spec B-02a criteria 1, 2; slice B-02-02): the
// owner's (`billing.setup.manage`). Shifa's list and picking from it need `pack.dental`; pricing many
// services at once is the price list's own and does not.
import { Body, Controller, Get, Inject, Post, Put } from '@nestjs/common';
import {
  billingDentalPick,
  billingDentalReady,
  billingPricesSet,
  type ReadyTreatments,
  type RequestBody,
  type ServiceRows,
} from '@shifa/contracts';
import {
  CurrentScope,
  type RequestScope,
  RequireEntitlement,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { DENTAL_PACK } from './dental-details.ts';
import { BillingDentalServicesService } from './dental-services.service.ts';

@Controller('billing/services')
export class BillingDentalServicesController {
  constructor(
    @Inject(BillingDentalServicesService) private readonly services: BillingDentalServicesService,
  ) {}

  @RequirePermission('billing.setup.manage')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(billingDentalReady)
  @Get('dental-ready')
  ready(@CurrentScope() scope: RequestScope): Promise<ReadyTreatments> {
    return this.services.ready(scope);
  }

  @RequirePermission('billing.setup.manage')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(billingDentalPick)
  @Post('dental')
  pick(
    @Body() body: RequestBody<typeof billingDentalPick>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<ServiceRows> {
    return this.services.pick(scope, body, request.requestId);
  }

  @RequirePermission('billing.setup.manage')
  @Contract(billingPricesSet)
  @Put('prices')
  price(
    @Body() body: RequestBody<typeof billingPricesSet>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<ServiceRows> {
    return this.services.price(scope, body, request.requestId);
  }
}
