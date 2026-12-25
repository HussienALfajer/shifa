// The routes of what the clinic releases to the patient (spec A-11b criteria 21 to 24, 53 to 56, 70;
// slice A-11b-03; the screen contract's `A11bRelease` and `A11bAppSettings` rows). A visit's releases
// are read with its note; each change needs `clinical.release` and one's own work, which the service
// checks in the record's branch. Of a doctor who cannot any more, the clinic's owner, known by the
// settings' key, takes back alone (OD-293): it too is checked in the service.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import {
  clinicalAttachmentRelease,
  clinicalDocumentRelease,
  clinicalSummaryDraft,
  clinicalSummarySend,
  clinicalSummaryWithdraw,
  clinicalVisitRelease,
  type PatientAppSettings,
  patientAppSettingsGet,
  patientAppSettingsSave,
  type Release,
  type RequestBody,
  type RequestParams,
  type VisitRelease,
  type VisitSummaryDraft,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequireAnyPermission,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { PatientAppSettingsService } from './patient-app-settings.service.ts';
import { ReleasesService } from './releases.service.ts';
import type { ClinicalWho } from './visit-access.ts';

@Controller('clinical')
export class ReleasesController {
  constructor(
    @Inject(ReleasesService) private readonly releases: ReleasesService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal): ClinicalWho {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('clinical.notes.view')
  @Contract(clinicalVisitRelease)
  @Get('visits/:id/release')
  read(
    @Param() params: RequestParams<typeof clinicalVisitRelease>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VisitRelease> {
    return this.releases.get(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('clinical.release')
  @Contract(clinicalSummaryDraft)
  @HttpCode(200)
  @Post('visits/:id/release/draft')
  draft(
    @Param() params: RequestParams<typeof clinicalSummaryDraft>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VisitSummaryDraft> {
    return this.releases.draft(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('clinical.release')
  @Contract(clinicalSummarySend)
  @Put('visits/:id/release/summary')
  send(
    @Param() params: RequestParams<typeof clinicalSummarySend>,
    @Body() body: RequestBody<typeof clinicalSummarySend>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Release> {
    return this.releases.send(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequireAnyPermission('clinical.release', 'clinic.settings.manage')
  @Contract(clinicalSummaryWithdraw)
  @HttpCode(200)
  @Post('visits/:id/release/summary/withdraw')
  withdraw(
    @Param() params: RequestParams<typeof clinicalSummaryWithdraw>,
    @Body() body: RequestBody<typeof clinicalSummaryWithdraw>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Release> {
    return this.releases.withdraw(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequireAnyPermission('clinical.release', 'clinic.settings.manage')
  @Contract(clinicalDocumentRelease)
  @Put('documents/:id/release')
  setDocument(
    @Param() params: RequestParams<typeof clinicalDocumentRelease>,
    @Body() body: RequestBody<typeof clinicalDocumentRelease>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Release> {
    const who = this.#who(scope, principal);
    return this.releases.setDocument(who, params.id, body, request.requestId);
  }

  @RequirePermission('clinical.release')
  @Contract(clinicalAttachmentRelease)
  @Put('attachments/:id/release')
  setAttachment(
    @Param() params: RequestParams<typeof clinicalAttachmentRelease>,
    @Body() body: RequestBody<typeof clinicalAttachmentRelease>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Release> {
    const who = this.#who(scope, principal);
    return this.releases.setAttachment(who, params.id, body, request.requestId);
  }
}

@Controller('settings/patient-app')
export class PatientAppSettingsController {
  constructor(
    @Inject(PatientAppSettingsService) private readonly settings: PatientAppSettingsService,
  ) {}

  @RequirePermission('clinic.settings.manage')
  @Contract(patientAppSettingsGet)
  @Get()
  read(@CurrentScope() scope: RequestScope): Promise<PatientAppSettings> {
    return this.settings.read(scope);
  }

  @RequirePermission('clinic.settings.manage')
  @Contract(patientAppSettingsSave)
  @Put()
  save(
    @Body() body: RequestBody<typeof patientAppSettingsSave>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientAppSettings> {
    return this.settings.save(scope, body, request.requestId);
  }
}
