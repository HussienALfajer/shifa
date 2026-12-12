// The price-list routes of slice A-06-04a (spec A-06 criteria 10, 51, 33; SCH-05; contract rows
// «الأسعار والخدمات» and «أضف خدمة»): the owner's list, service, add and change
// (`billing.setup.manage`; a support session reads, the search being a read by POST so its text
// stays out of the URL) and a branch's active services for reception (`billing.charge`). Every
// handler takes the scope the guard checked.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, Query } from '@nestjs/common';
import {
  type BranchServiceList,
  billingBranchServices,
  billingFrequentServices,
  billingService,
  billingServiceCreate,
  billingServicesSearch,
  billingServiceUpdate,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type ServiceDetail,
  type ServicePage,
  type ServiceSaved,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  ReadInBody,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { BillingServicesService } from './services.service.ts';

@Controller('billing/services')
export class BillingServicesController {
  constructor(
    @Inject(BillingServicesService) private readonly services: BillingServicesService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('billing.setup.manage')
  @ReadInBody()
  @Contract(billingServicesSearch)
  @HttpCode(200)
  @Post('search')
  search(
    @Body() body: RequestBody<typeof billingServicesSearch>,
    @CurrentScope() scope: RequestScope,
  ): Promise<ServicePage> {
    return this.services.search(scope, body);
  }

  @RequirePermission('billing.charge')
  @Contract(billingBranchServices)
  @Get()
  forBranch(
    @Query() query: RequestQuery<typeof billingBranchServices>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<BranchServiceList> {
    return this.services.forBranch(
      { scope, permissions: this.permissions, principal },
      query.branchId,
    );
  }

  @RequirePermission('billing.charge')
  @Contract(billingFrequentServices)
  @Get('frequent')
  frequent(
    @Query() query: RequestQuery<typeof billingFrequentServices>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<BranchServiceList> {
    return this.services.frequent(
      { scope, permissions: this.permissions, principal },
      query.doctorMemberId,
      query.branchId,
    );
  }

  @RequirePermission('billing.setup.manage')
  @Contract(billingService)
  @Get(':id')
  read(
    @Param() params: RequestParams<typeof billingService>,
    @CurrentScope() scope: RequestScope,
  ): Promise<ServiceDetail> {
    return this.services.read(scope, params.id);
  }

  @RequirePermission('billing.setup.manage')
  @Contract(billingServiceCreate)
  @Post()
  create(
    @Body() body: RequestBody<typeof billingServiceCreate>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<ServiceSaved> {
    return this.services.create(scope, body, request.requestId);
  }

  @RequirePermission('billing.setup.manage')
  @Contract(billingServiceUpdate)
  @Put(':id')
  update(
    @Param() params: RequestParams<typeof billingServiceUpdate>,
    @Body() body: RequestBody<typeof billingServiceUpdate>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<ServiceSaved> {
    return this.services.update(scope, params.id, body, request.requestId);
  }
}
