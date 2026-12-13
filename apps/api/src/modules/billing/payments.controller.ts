// The payment and receipt routes of slice A-06-06 (spec A-06 criteria 8, 15–17, 21, 30, 31, 33,
// 39–41, 47; contract rows «الدفع», «دفع الكل، الأقدم أولًا», «الإيصال»): the preview and the
// payment (`billing.charge`; the services also need `billing.cash.session` in the invoices' branch
// and the member's own open session), and the receipt read and print (`billing.view`; the branch
// and the doctor's own-patients limit are checked in the service). Every handler takes the scope
// the guard checked.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query } from '@nestjs/common';
import {
  billingPayment,
  billingPaymentPreview,
  billingReceipt,
  billingReceiptPrint,
  type PaymentPreview,
  type PaymentResult,
  type Receipt,
  type ReceiptPrint,
  type RequestBody,
  type RequestParams,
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
import type { Who } from './invoice-access.ts';
import { BillingPaymentsService } from './payments.service.ts';
import { BillingReceiptsService } from './receipts.service.ts';

@Controller('billing')
export class BillingPaymentsController {
  constructor(
    @Inject(BillingPaymentsService) private readonly payments: BillingPaymentsService,
    @Inject(BillingReceiptsService) private readonly receipts: BillingReceiptsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal): Who {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('billing.charge')
  @Contract(billingPaymentPreview)
  @HttpCode(200)
  @Post('payments/preview')
  preview(
    @Body() body: RequestBody<typeof billingPaymentPreview>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<PaymentPreview> {
    return this.payments.preview(this.#who(scope, principal), body);
  }

  @RequirePermission('billing.charge')
  @Contract(billingPayment)
  @Post('payments')
  pay(
    @Body() body: RequestBody<typeof billingPayment>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PaymentResult> {
    return this.payments.pay(this.#who(scope, principal), body, request.requestId);
  }

  @RequirePermission('billing.view')
  @Contract(billingReceipt)
  @Get('receipts/:id')
  read(
    @Param() params: RequestParams<typeof billingReceipt>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Receipt> {
    return this.receipts.read(this.#who(scope, principal), params.id);
  }

  @RequirePermission('billing.view')
  @Contract(billingReceiptPrint)
  @Get('receipts/:id/print')
  print(
    @Param() params: RequestParams<typeof billingReceiptPrint>,
    @Query() query: RequestQuery<typeof billingReceiptPrint>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ReceiptPrint> {
    return this.receipts.print(this.#who(scope, principal), params.id, query.width);
  }
}
