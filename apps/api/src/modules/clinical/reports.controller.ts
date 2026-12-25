// The report routes (spec A-08 criteria 19–21, 33, 47, 48, 50; slice A-08-05; the screen contract's
// «التقارير» rows). All are the writing doctor's own; a support session begins, reads and issues
// none. The issued report is a document: documents.controller.ts, prints.controller.ts.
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
  clinicalReportAdd,
  clinicalReportDiscard,
  clinicalReportGet,
  clinicalReportIssue,
  clinicalReportSave,
  type IssuedDocument,
  meReportAddressees,
  type ReportAddressees,
  type ReportDraft,
  type ReportPage,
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
import { ReportsService } from './reports.service.ts';
import type { ClinicalWho } from './visit-access.ts';

@Controller('clinical')
export class ReportsController {
  constructor(
    @Inject(ReportsService) private readonly reports: ReportsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalReportAdd)
  @HttpCode(200)
  @Post('patients/:id/reports')
  add(
    @Param() params: RequestParams<typeof clinicalReportAdd>,
    @Body() body: RequestBody<typeof clinicalReportAdd>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ReportDraft> {
    return this.reports.add(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalReportGet)
  @Get('reports/:id')
  get(
    @Param() params: RequestParams<typeof clinicalReportGet>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ReportPage> {
    return this.reports.get(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalReportSave)
  @Put('reports/:id')
  save(
    @Param() params: RequestParams<typeof clinicalReportSave>,
    @Body() body: RequestBody<typeof clinicalReportSave>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ReportDraft> {
    return this.reports.save(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalReportDiscard)
  @HttpCode(204)
  @Delete('reports/:id')
  async discard(
    @Param() params: RequestParams<typeof clinicalReportDiscard>,
    @Query() query: RequestQuery<typeof clinicalReportDiscard>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    const who = this.#who(scope, principal);
    await this.reports.discard(who, params.id, query.expectVersion, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalReportIssue)
  @HttpCode(200)
  @Post('reports/:id/issue')
  issue(
    @Param() params: RequestParams<typeof clinicalReportIssue>,
    @Body() body: RequestBody<typeof clinicalReportIssue>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<IssuedDocument> {
    return this.reports.issue(this.#who(scope, principal), params.id, body, request.requestId);
  }

  #who(scope: RequestScope, principal: Principal): ClinicalWho {
    return { scope, principal, permissions: this.permissions };
  }
}

@Controller('me')
export class ReportAddresseesController {
  constructor(
    @Inject(ReportsService) private readonly reports: ReportsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.notes.write')
  @Contract(meReportAddressees)
  @Get('report-addressees')
  addressees(
    @Query() query: RequestQuery<typeof meReportAddressees>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ReportAddressees> {
    return this.reports.addressees({ scope, principal, permissions: this.permissions }, query.kind);
  }
}
