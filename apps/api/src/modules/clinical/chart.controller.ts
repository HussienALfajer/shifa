// The chart's clinical reads (spec A-07 criteria 15, 16, 28, 47, 48; slice A-07-05), for
// `clinical.notes.view`: the guard refuses reception and accounting, and an owner whose switch is
// off with `clinical_toggle_off`; the service decides whether the member sees the chart.
import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import {
  type ChartSummary,
  type ChartTimeline,
  clinicalChartSummary,
  clinicalChartTimeline,
  clinicalPatientAlerts,
  clinicalVisitBrief,
  type PatientAlerts,
  type RequestParams,
  type RequestQuery,
  type VisitBrief,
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
import { ChartService } from './chart.service.ts';

@Controller('clinical')
export class ChartController {
  constructor(
    @Inject(ChartService) private readonly charts: ChartService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.notes.view')
  @Contract(clinicalPatientAlerts)
  @Get('patients/:id/alerts')
  alerts(
    @Param() params: RequestParams<typeof clinicalPatientAlerts>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientAlerts> {
    const who = { scope, principal, permissions: this.permissions };
    return this.charts.alerts(who, params.id, request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @Contract(clinicalChartSummary)
  @Get('patients/:id/summary')
  summary(
    @Param() params: RequestParams<typeof clinicalChartSummary>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ChartSummary> {
    const who = { scope, principal, permissions: this.permissions };
    return this.charts.summary(who, params.id, request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @Contract(clinicalChartTimeline)
  @Get('patients/:id/timeline')
  timeline(
    @Param() params: RequestParams<typeof clinicalChartTimeline>,
    @Query() query: RequestQuery<typeof clinicalChartTimeline>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ChartTimeline> {
    const who = { scope, principal, permissions: this.permissions };
    return this.charts.timeline(who, params.id, query, request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @Contract(clinicalVisitBrief)
  @Get('visits/:id/brief')
  brief(
    @Param() params: RequestParams<typeof clinicalVisitBrief>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VisitBrief> {
    const who = { scope, principal, permissions: this.permissions };
    return this.charts.brief(who, params.id, request.requestId);
  }
}
