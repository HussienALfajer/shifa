// The refund routes of slice A-06-07 (spec A-06 criteria 20, 44; contract rows «استرداد»
// `refundFull`, `refundLine`, `refundShort`, `refundDenied`): the preview and the refund
// (`billing.refund`; the service checks it again in the branch of what is refunded, the reach
// there, and the member's own open session for a refund to cash). Every handler takes the scope
// the guard checked.
import { Body, Controller, HttpCode, Inject, Post } from '@nestjs/common';
import {
  billingRefund,
  billingRefundPreview,
  type RefundPreview,
  type RefundResult,
  type RequestBody,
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
import type { Who } from './invoice-access.ts';
import { BillingRefundsService } from './refunds.service.ts';

@Controller('billing')
export class BillingRefundsController {
  constructor(
    @Inject(BillingRefundsService) private readonly refunds: BillingRefundsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal): Who {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('billing.refund')
  @Contract(billingRefundPreview)
  @HttpCode(200)
  @Post('refunds/preview')
  preview(
    @Body() body: RequestBody<typeof billingRefundPreview>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<RefundPreview> {
    return this.refunds.preview(this.#who(scope, principal), body);
  }

  @RequirePermission('billing.refund')
  @Contract(billingRefund)
  @Post('refunds')
  refund(
    @Body() body: RequestBody<typeof billingRefund>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<RefundResult> {
    return this.refunds.refund(this.#who(scope, principal), body, request.requestId);
  }
}
