// `/reports` (slice A-12-02; screen contract «التقارير»). Which right a report needs depends on its
// key, so the three reads ask for any of them and the service for the one: 403 `forbidden`.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query } from '@nestjs/common';
import {
  type InstallmentCallResult,
  installmentCallAdd,
  type Report,
  type ReportRows,
  type ReportsHome,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  reportRead,
  reportRowsRead,
  reportsHome,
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
import { ReportFileJob } from './report-file-job.ts';
import type { Who } from './report-scope.ts';
import { ReportsService } from './reports.service.ts';

@Controller('reports')
export class ReportsController {
  constructor(
    @Inject(ReportsService) private readonly reports: ReportsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
    @Inject(ReportFileJob) private readonly files: ReportFileJob,
  ) {}

  #who(scope: RequestScope, principal: Principal): Who {
    return { scope, principal, permissions: this.permissions };
  }

  @RequireAnyPermission('reports.finance', 'reports.activity', 'billing.view')
  @Contract(reportsHome)
  @Get()
  home(
    @Query() query: RequestQuery<typeof reportsHome>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ReportsHome> {
    // After a restart no timer is left: the files whose day is over go now.
    this.files.nudge(scope);
    return this.reports.home(this.#who(scope, principal), query);
  }

  @RequireAnyPermission('reports.finance', 'reports.activity', 'billing.view')
  @Contract(reportRead)
  @Get(':key')
  report(
    @Param() params: RequestParams<typeof reportRead>,
    @Query() query: RequestQuery<typeof reportRead>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Report> {
    return this.reports.report(this.#who(scope, principal), params.key, query);
  }

  @RequireAnyPermission('reports.finance', 'reports.activity', 'billing.view')
  @Contract(reportRowsRead)
  @Get(':key/rows')
  rows(
    @Param() params: RequestParams<typeof reportRowsRead>,
    @Query() query: RequestQuery<typeof reportRowsRead>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ReportRows> {
    return this.reports.rows(this.#who(scope, principal), params.key, query);
  }

  @RequirePermission('billing.charge')
  @Contract(installmentCallAdd)
  @Post('installments/:installmentId/calls')
  @HttpCode(201)
  call(
    @Param() params: RequestParams<typeof installmentCallAdd>,
    @Body() body: RequestBody<typeof installmentCallAdd>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<InstallmentCallResult> {
    return this.reports.call(this.#who(scope, principal), params.installmentId, body);
  }
}
