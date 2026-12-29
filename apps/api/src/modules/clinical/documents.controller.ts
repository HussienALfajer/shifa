// Issuing a prescription and the documents issued (spec A-08 criteria 9, 10, 21, 35, 37, 49, 50; slice
// A-08-03; the screen contract's «إصدار الوصفة» and «المستندات» rows). Writing is the document's own
// doctor's; a support session opens a document and never writes one.
import { Body, Controller, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import {
  type CancelledDocument,
  clinicalDocumentCancel,
  clinicalDocumentGet,
  clinicalPrescriptionIssue,
  clinicalPrescriptionPreview,
  type DocumentView,
  type IssuedDocument,
  type PrescriptionPreview,
  type RequestBody,
  type RequestParams,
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
import { DocumentsService } from './documents.service.ts';
import { IssuingService } from './issuing.service.ts';
import type { ClinicalWho } from './visit-access.ts';

@Controller('clinical')
export class DocumentsController {
  constructor(
    @Inject(IssuingService) private readonly issuing: IssuingService,
    @Inject(DocumentsService) private readonly documents: DocumentsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalPrescriptionPreview)
  @HttpCode(200)
  @Post('prescriptions/:id/preview')
  preview(
    @Param() params: RequestParams<typeof clinicalPrescriptionPreview>,
    @Body() body: RequestBody<typeof clinicalPrescriptionPreview>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PrescriptionPreview> {
    return this.issuing.preview(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalPrescriptionIssue)
  @HttpCode(200)
  @Post('prescriptions/:id/issue')
  issue(
    @Param() params: RequestParams<typeof clinicalPrescriptionIssue>,
    @Body() body: RequestBody<typeof clinicalPrescriptionIssue>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<IssuedDocument> {
    return this.issuing.issue(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequireAnyPermission('clinical.notes.view', 'dental.plans.view')
  @Contract(clinicalDocumentGet)
  @Get('documents/:id')
  get(
    @Param() params: RequestParams<typeof clinicalDocumentGet>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DocumentView> {
    return this.documents.get(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalDocumentCancel)
  @HttpCode(200)
  @Post('documents/:id/cancel')
  cancel(
    @Param() params: RequestParams<typeof clinicalDocumentCancel>,
    @Body() body: RequestBody<typeof clinicalDocumentCancel>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<CancelledDocument> {
    return this.documents.cancel(this.#who(scope, principal), params.id, body, request.requestId);
  }

  #who(scope: RequestScope, principal: Principal): ClinicalWho {
    return { scope, principal, permissions: this.permissions };
  }
}
