// The invoice routes of slice A-06-04b (spec A-06 criteria 11–14, 35–38, 33; contract rows
// «الفاتورة», «إلغاء الفاتورة», «تكلفة المخبر», «بانتظار الدفع اليوم», «طباعة الفاتورة»): open,
// change, convert and issue a draft (`billing.charge`), void (`billing.void`), and read, list and
// print (`billing.view`). The branch is checked again in the services (the invoice's own branch);
// every handler takes the scope the guard checked.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, Query } from '@nestjs/common';
import {
  billingInvoice,
  billingInvoiceCurrency,
  billingInvoiceIssue,
  billingInvoiceLabCost,
  billingInvoiceList,
  billingInvoiceOpen,
  billingInvoicePrint,
  billingInvoiceUpdate,
  billingInvoiceVoid,
  type Invoice,
  type InvoicePrint,
  type InvoiceVoidResult,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type UnpaidInvoiceList,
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
import { BillingInvoiceActionsService } from './invoice-actions.service.ts';
import { BillingInvoicesService } from './invoices.service.ts';

@Controller('billing/invoices')
export class BillingInvoicesController {
  constructor(
    @Inject(BillingInvoicesService) private readonly invoices: BillingInvoicesService,
    @Inject(BillingInvoiceActionsService) private readonly actions: BillingInvoiceActionsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal): Who {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('billing.charge')
  @Contract(billingInvoiceOpen)
  @Post()
  open(
    @Body() body: RequestBody<typeof billingInvoiceOpen>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Invoice> {
    return this.invoices.open(this.#who(scope, principal), body);
  }

  @RequirePermission('billing.view')
  @Contract(billingInvoiceList)
  @Get()
  list(
    @Query() query: RequestQuery<typeof billingInvoiceList>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<UnpaidInvoiceList> {
    return this.actions.unpaidToday(this.#who(scope, principal), query.branchId);
  }

  @RequirePermission('billing.view')
  @Contract(billingInvoice)
  @Get(':id')
  read(
    @Param() params: RequestParams<typeof billingInvoice>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Invoice> {
    return this.invoices.read(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('billing.charge')
  @Contract(billingInvoiceUpdate)
  @Put(':id')
  update(
    @Param() params: RequestParams<typeof billingInvoiceUpdate>,
    @Body() body: RequestBody<typeof billingInvoiceUpdate>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Invoice> {
    return this.invoices.update(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('billing.charge')
  @Contract(billingInvoiceCurrency)
  @HttpCode(200)
  @Post(':id/currency')
  currency(
    @Param() params: RequestParams<typeof billingInvoiceCurrency>,
    @Body() body: RequestBody<typeof billingInvoiceCurrency>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Invoice> {
    return this.invoices.currency(this.#who(scope, principal), params.id, body);
  }

  @RequirePermission('billing.charge')
  @Contract(billingInvoiceIssue)
  @HttpCode(200)
  @Post(':id/issue')
  issue(
    @Param() params: RequestParams<typeof billingInvoiceIssue>,
    @Body() body: RequestBody<typeof billingInvoiceIssue>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Invoice> {
    return this.invoices.issue(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('billing.void')
  @Contract(billingInvoiceVoid)
  @HttpCode(200)
  @Post(':id/void')
  void(
    @Param() params: RequestParams<typeof billingInvoiceVoid>,
    @Body() body: RequestBody<typeof billingInvoiceVoid>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<InvoiceVoidResult> {
    return this.actions.void(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('billing.charge')
  @Contract(billingInvoiceLabCost)
  @Put(':id/lines/:lineId/lab-cost')
  labCost(
    @Param() params: RequestParams<typeof billingInvoiceLabCost>,
    @Body() body: RequestBody<typeof billingInvoiceLabCost>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Invoice> {
    return this.actions.labCost(
      this.#who(scope, principal),
      params.id,
      params.lineId,
      body,
      request.requestId,
    );
  }

  @RequirePermission('billing.view')
  @Contract(billingInvoicePrint)
  @Get(':id/print')
  print(
    @Param() params: RequestParams<typeof billingInvoicePrint>,
    @Query() query: RequestQuery<typeof billingInvoicePrint>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<InvoicePrint> {
    return this.actions.print(
      this.#who(scope, principal),
      params.id,
      query.copy === true,
      query.plan === true,
    );
  }
}
