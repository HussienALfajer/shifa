// Printing, the stored PDF, «أوراق اليوم» and the blank sheet (spec A-08 criteria 22, 25–27, 55, 56;
// slice A-08-04). A doctor prints their own document without the print key, so those routes carry the
// key every member holds and print-access.ts asks for the rest. A support session prints nothing: it
// makes no POST, and the two GETs say so themselves.
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  type BlankSheet,
  clinicalBlankSheet,
  clinicalDocumentFile,
  clinicalDocumentPrint,
  clinicalDocumentRecovered,
  clinicalDocumentsToday,
  type PrintedDocument,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type TodayDocument,
  type TodayDocuments,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  NotInSupportSession,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequireAnyPermission,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { PrintingService } from './printing.service.ts';
import { TodaysPapersService } from './todays-papers.service.ts';
import type { ClinicalWho } from './visit-access.ts';

@Controller('clinical')
export class PrintsController {
  constructor(
    @Inject(PrintingService) private readonly printing: PrintingService,
    @Inject(TodaysPapersService) private readonly papers: TodaysPapersService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinic.capabilities.view')
  @Contract(clinicalDocumentPrint)
  @HttpCode(200)
  @Post('documents/:id/prints')
  print(
    @Param() params: RequestParams<typeof clinicalDocumentPrint>,
    @Body() body: RequestBody<typeof clinicalDocumentPrint>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PrintedDocument> {
    const who = this.#who(scope, principal);
    return this.printing.print(who, params.id, body.commandId, request.requestId);
  }

  @RequireAnyPermission('clinical.documents.print', 'dental.plans.view')
  @NotInSupportSession()
  @Contract(clinicalDocumentFile)
  @Header('content-security-policy', "default-src 'none'")
  @Header('cross-origin-resource-policy', 'same-origin')
  @Header('x-content-type-options', 'nosniff')
  @Get('documents/:id/file')
  async file(
    @Param() params: RequestParams<typeof clinicalDocumentFile>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<StreamableFile> {
    const who = this.#who(scope, principal);
    const { bytes, name } = await this.printing.file(who, params.id, request.requestId);
    return new StreamableFile(bytes, {
      type: 'application/pdf',
      length: bytes.length,
      disposition: `attachment; filename="${name}"`,
    });
  }

  @RequireAnyPermission('clinical.documents.print', 'dental.plans.view')
  @Contract(clinicalDocumentsToday)
  @HttpCode(200)
  @Post('documents/today')
  today(
    @Body() body: RequestBody<typeof clinicalDocumentsToday>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<TodayDocuments> {
    return this.papers.list(this.#who(scope, principal), body);
  }

  @RequirePermission('clinic.capabilities.view')
  @Contract(clinicalDocumentRecovered)
  @HttpCode(200)
  @Post('documents/:id/recovered')
  recovered(
    @Param() params: RequestParams<typeof clinicalDocumentRecovered>,
    @Body() body: RequestBody<typeof clinicalDocumentRecovered>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<TodayDocument> {
    const who = this.#who(scope, principal);
    return this.papers.recovered(who, params.id, body.commandId, request.requestId);
  }

  @RequirePermission('clinic.capabilities.view')
  @NotInSupportSession()
  @Contract(clinicalBlankSheet)
  @Get('blank-sheet')
  blankSheet(
    @Query() query: RequestQuery<typeof clinicalBlankSheet>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<BlankSheet> {
    return this.papers.blankSheet(this.#who(scope, principal), query.doctorId);
  }

  #who(scope: RequestScope, principal: Principal): ClinicalWho {
    return { scope, principal, permissions: this.permissions };
  }
}
