// The mouth on paper and in the patient's app (spec B-01b criteria 6, 11 to 13; slice B-01-06; the B-01
// screen contract). A route asks its one key; that the member is a dentist, and of which visit or
// branch, is decided in the services. The body names nothing of the mouth but versions of teeth.
import { Body, Controller, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import {
  clinicalTeethCopyPreview,
  clinicalTeethIssue,
  clinicalTeethPreview,
  clinicalTeethSend,
  clinicalTeethWithdraw,
  type IssuedDocument,
  type Release,
  type RequestBody,
  type RequestParams,
  type TeethCopyPreview,
  type TeethPreview,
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
import { TeethPrintService } from './teeth-print.service.ts';
import { TeethReleaseService } from './teeth-release.service.ts';
import type { ClinicalWho } from './visit-access.ts';

@Controller('clinical')
export class TeethPapersController {
  constructor(
    @Inject(TeethPrintService) private readonly prints: TeethPrintService,
    @Inject(TeethReleaseService) private readonly releases: TeethReleaseService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal): ClinicalWho {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('clinical.documents.print')
  @Contract(clinicalTeethPreview)
  @HttpCode(200)
  @Post('patients/:id/teeth/preview')
  preview(
    @Param() params: RequestParams<typeof clinicalTeethPreview>,
    @Body() body: RequestBody<typeof clinicalTeethPreview>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<TeethPreview> {
    return this.prints.preview(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.documents.print')
  @Contract(clinicalTeethIssue)
  @HttpCode(200)
  @Post('patients/:id/teeth/issue')
  issue(
    @Param() params: RequestParams<typeof clinicalTeethIssue>,
    @Body() body: RequestBody<typeof clinicalTeethIssue>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<IssuedDocument> {
    return this.prints.issue(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.release')
  @Contract(clinicalTeethCopyPreview)
  @HttpCode(200)
  @Post('visits/:id/release/teeth/preview')
  copy(
    @Param() params: RequestParams<typeof clinicalTeethCopyPreview>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<TeethCopyPreview> {
    return this.releases.preview(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('clinical.release')
  @Contract(clinicalTeethSend)
  @Put('visits/:id/release/teeth')
  send(
    @Param() params: RequestParams<typeof clinicalTeethSend>,
    @Body() body: RequestBody<typeof clinicalTeethSend>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Release> {
    return this.releases.send(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequireAnyPermission('clinical.release', 'clinic.settings.manage')
  @Contract(clinicalTeethWithdraw)
  @HttpCode(200)
  @Post('visits/:id/release/teeth/withdraw')
  withdraw(
    @Param() params: RequestParams<typeof clinicalTeethWithdraw>,
    @Body() body: RequestBody<typeof clinicalTeethWithdraw>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Release> {
    return this.releases.withdraw(this.#who(scope, principal), params.id, body, request.requestId);
  }
}
