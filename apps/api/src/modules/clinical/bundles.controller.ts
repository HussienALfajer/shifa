// The plan bundle routes (spec A-08 criteria 17, 18, 45, 46; slice A-08-05; the screen contract's
// «قوالبي وباقاتي» and «تطبيق باقة» rows). All are a doctor's; a support session has none of them.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type BundlePreview,
  clinicalBundleAdd,
  clinicalBundleApply,
  clinicalBundleChange,
  clinicalBundleCopy,
  clinicalBundlePreview,
  clinicalBundleRemove,
  clinicalBundles,
  clinicalBundleUndo,
  type PlanBundle,
  type PlanBundles,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type VisitPlan,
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
import { BundlesService } from './bundles.service.ts';
import { VisitBundlesService } from './visit-bundles.service.ts';

@Controller('clinical/bundles')
export class BundlesController {
  constructor(
    @Inject(BundlesService) private readonly bundles: BundlesService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalBundles)
  @Get()
  list(
    @Query() query: RequestQuery<typeof clinicalBundles>,
    @CurrentScope() scope: RequestScope,
  ): Promise<PlanBundles> {
    return this.bundles.list(scope, query.scope);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalBundleAdd)
  @HttpCode(200)
  @Post()
  add(
    @Body() body: RequestBody<typeof clinicalBundleAdd>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlanBundle> {
    const who = { scope, principal, permissions: this.permissions };
    return this.bundles.add(who, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalBundleChange)
  @Put(':id')
  change(
    @Param() params: RequestParams<typeof clinicalBundleChange>,
    @Body() body: RequestBody<typeof clinicalBundleChange>,
    @CurrentScope() scope: RequestScope,
  ): Promise<PlanBundle> {
    return this.bundles.change(scope, params.id, body);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalBundleRemove)
  @HttpCode(204)
  @Delete(':id')
  remove(
    @Param() params: RequestParams<typeof clinicalBundleRemove>,
    @Query() query: RequestQuery<typeof clinicalBundleRemove>,
    @CurrentScope() scope: RequestScope,
  ): Promise<void> {
    return this.bundles.remove(scope, params.id, query.expectVersion);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalBundleCopy)
  @HttpCode(200)
  @Post(':id/copy')
  copy(
    @Param() params: RequestParams<typeof clinicalBundleCopy>,
    @Body() body: RequestBody<typeof clinicalBundleCopy>,
    @CurrentScope() scope: RequestScope,
  ): Promise<PlanBundle> {
    return this.bundles.copy(scope, params.id, body.commandId);
  }
}

@Controller('clinical/visits')
export class VisitBundlesController {
  constructor(
    @Inject(VisitBundlesService) private readonly bundles: VisitBundlesService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalBundlePreview)
  @HttpCode(200)
  @Post(':id/bundle-preview')
  preview(
    @Param() params: RequestParams<typeof clinicalBundlePreview>,
    @Body() body: RequestBody<typeof clinicalBundlePreview>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<BundlePreview> {
    const who = { scope, principal, permissions: this.permissions };
    return this.bundles.preview(who, params.id, body.bundleId, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalBundleApply)
  @HttpCode(200)
  @Post(':id/bundles')
  apply(
    @Param() params: RequestParams<typeof clinicalBundleApply>,
    @Body() body: RequestBody<typeof clinicalBundleApply>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VisitPlan> {
    const who = { scope, principal, permissions: this.permissions };
    return this.bundles.apply(who, params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalBundleUndo)
  @Delete(':id/bundles/:applicationId')
  undo(
    @Param() params: RequestParams<typeof clinicalBundleUndo>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VisitPlan> {
    const who = { scope, principal, permissions: this.permissions };
    return this.bundles.undo(who, params.id, params.applicationId, request.requestId);
  }
}
