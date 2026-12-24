// The installment plan route of slice A-06-07 (spec A-06 criteria 19, 43; contract rows «التقسيط»
// `planNew`, `planEdit`): `billing.charge`, the service checks the invoice's branch and the
// doctor's own-patients limit. The schedule print is `GET /billing/invoices/:id/print?plan=true`.
import { Body, Controller, Inject, Param, Put } from '@nestjs/common';
import {
  billingInvoicePlan,
  billingInvoicePlanReminders,
  type Invoice,
  type RequestBody,
  type RequestParams,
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
import { BillingPlansService } from './plans.service.ts';

@Controller('billing/invoices')
export class BillingPlansController {
  constructor(
    @Inject(BillingPlansService) private readonly plans: BillingPlansService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('billing.charge')
  @Contract(billingInvoicePlan)
  @Put(':id/plan')
  save(
    @Param() params: RequestParams<typeof billingInvoicePlan>,
    @Body() body: RequestBody<typeof billingInvoicePlan>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Invoice> {
    return this.plans.save(
      { scope, principal, permissions: this.permissions },
      params.id,
      body,
      request.requestId,
    );
  }

  @RequirePermission('billing.charge')
  @Contract(billingInvoicePlanReminders)
  @Put(':id/plan/reminders')
  reminders(
    @Param() params: RequestParams<typeof billingInvoicePlanReminders>,
    @Body() body: RequestBody<typeof billingInvoicePlanReminders>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Invoice> {
    return this.plans.reminders(
      { scope, principal, permissions: this.permissions },
      params.id,
      body,
      request.requestId,
    );
  }
}
