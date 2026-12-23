// The history routes (spec A-07 criteria 14, 49–51; slice A-07-05): read with `clinical.notes.view`,
// written with `clinical.intake.write` (the doctor and the assistant), confirmed with
// `clinical.notes.write` (the doctor). The service decides whether the member sees the chart, and
// refuses a writer whose reading was switched off.
import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Put } from '@nestjs/common';
import {
  type AllergenList,
  clinicalAllergens,
  clinicalHistory,
  clinicalHistoryAdd,
  clinicalHistoryChange,
  clinicalHistoryConfirm,
  clinicalHistoryEnd,
  clinicalHistoryReviewed,
  clinicalHistoryRevisions,
  clinicalNoKnownAllergy,
  type HistoryItem,
  type HistoryReviewResult,
  type HistoryRevisions,
  type NoKnownAllergyResult,
  type PatientHistory,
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
import { HistoryService } from './history.service.ts';

@Controller('clinical')
export class HistoryController {
  constructor(
    @Inject(HistoryService) private readonly history: HistoryService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.intake.write')
  @Contract(clinicalAllergens)
  @Get('lists/allergens')
  allergens(@CurrentScope() scope: RequestScope): Promise<AllergenList> {
    return this.history.commonAgents(scope);
  }

  @RequirePermission('clinical.notes.view')
  @Contract(clinicalHistory)
  @Get('patients/:id/history')
  get(
    @Param() params: RequestParams<typeof clinicalHistory>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientHistory> {
    const who = { scope, principal, permissions: this.permissions };
    return this.history.get(who, params.id, request.requestId);
  }

  @RequirePermission('clinical.intake.write')
  @Contract(clinicalHistoryAdd)
  @HttpCode(200)
  @Post('patients/:id/history')
  add(
    @Param() params: RequestParams<typeof clinicalHistoryAdd>,
    @Body() body: RequestBody<typeof clinicalHistoryAdd>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<HistoryItem> {
    const who = { scope, principal, permissions: this.permissions };
    return this.history.add(who, params.id, body, request.requestId);
  }

  @RequirePermission('clinical.intake.write')
  @Contract(clinicalNoKnownAllergy)
  @Put('patients/:id/history/no-known-allergy')
  noKnownAllergy(
    @Param() params: RequestParams<typeof clinicalNoKnownAllergy>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<NoKnownAllergyResult> {
    const who = { scope, principal, permissions: this.permissions };
    return this.history.noKnownAllergy(who, params.id, request.requestId);
  }

  @RequirePermission('clinical.intake.write')
  @Contract(clinicalHistoryReviewed)
  @HttpCode(200)
  @Post('patients/:id/history/reviewed')
  reviewed(
    @Param() params: RequestParams<typeof clinicalHistoryReviewed>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<HistoryReviewResult> {
    const who = { scope, principal, permissions: this.permissions };
    return this.history.reviewed(who, params.id, request.requestId);
  }

  @RequirePermission('clinical.intake.write')
  @Contract(clinicalHistoryChange)
  @Patch('history/:id')
  change(
    @Param() params: RequestParams<typeof clinicalHistoryChange>,
    @Body() body: RequestBody<typeof clinicalHistoryChange>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<HistoryItem> {
    const who = { scope, principal, permissions: this.permissions };
    return this.history.change(who, params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @Contract(clinicalHistoryRevisions)
  @Get('history/:id/revisions')
  revisions(
    @Param() params: RequestParams<typeof clinicalHistoryRevisions>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<HistoryRevisions> {
    const who = { scope, principal, permissions: this.permissions };
    return this.history.revisions(who, params.id, request.requestId);
  }

  @RequirePermission('clinical.intake.write')
  @Contract(clinicalHistoryEnd)
  @HttpCode(200)
  @Post('history/:id/end')
  end(
    @Param() params: RequestParams<typeof clinicalHistoryEnd>,
    @Body() body: RequestBody<typeof clinicalHistoryEnd>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<HistoryItem> {
    const who = { scope, principal, permissions: this.permissions };
    return this.history.end(who, params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalHistoryConfirm)
  @HttpCode(200)
  @Post('history/:id/confirm')
  confirm(
    @Param() params: RequestParams<typeof clinicalHistoryConfirm>,
    @Body() body: RequestBody<typeof clinicalHistoryConfirm>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<HistoryItem> {
    const who = { scope, principal, permissions: this.permissions };
    return this.history.confirm(who, params.id, body.expectVersion, request.requestId);
  }
}
