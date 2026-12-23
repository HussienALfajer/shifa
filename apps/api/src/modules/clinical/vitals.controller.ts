// The vitals routes (spec A-07 criteria 2, 8–10, 43–45; slice A-07-03; the screen contract's
// «العلامات الحيوية» rows), for `clinical.intake.write` (doctor, assistant). The service decides the
// branch, "my patients only" and the visit's state.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, Query } from '@nestjs/common';
import {
  clinicalVitalsContext,
  clinicalVitalsCorrect,
  clinicalVitalsRecord,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type VitalsContext,
  type VitalsSaved,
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
import { VitalsService } from './vitals.service.ts';

@Controller('clinical/vitals')
export class VitalsController {
  constructor(
    @Inject(VitalsService) private readonly vitals: VitalsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.intake.write')
  @Contract(clinicalVitalsContext)
  @Get('context')
  context(
    @Query() query: RequestQuery<typeof clinicalVitalsContext>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VitalsContext> {
    const who = { scope, principal, permissions: this.permissions };
    return this.vitals.context(who, query, request.requestId);
  }

  @RequirePermission('clinical.intake.write')
  @Contract(clinicalVitalsRecord)
  @HttpCode(200)
  @Post()
  record(
    @Body() body: RequestBody<typeof clinicalVitalsRecord>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VitalsSaved> {
    const who = { scope, principal, permissions: this.permissions };
    return this.vitals.record(who, body, request.requestId);
  }

  @RequirePermission('clinical.intake.write')
  @Contract(clinicalVitalsCorrect)
  @Put(':id')
  correct(
    @Param() params: RequestParams<typeof clinicalVitalsCorrect>,
    @Body() body: RequestBody<typeof clinicalVitalsCorrect>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VitalsSaved> {
    const who = { scope, principal, permissions: this.permissions };
    return this.vitals.correct(who, params.id, body, request.requestId);
  }
}
