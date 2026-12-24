// The visit's routes of slice A-07-06 (spec A-07 criteria 6, 17, 34; the screen contract's «الزيارة»
// rows), for `clinical.notes.write` (the doctor): the previous visit's section and the services. The
// service decides whose visit it is and its state; the billing module what a price shows.
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import {
  clinicalFollowUpPlan,
  clinicalPreviousSection,
  clinicalServiceAdd,
  clinicalServiceChoices,
  clinicalServiceRemove,
  type PlanFollowUpResult,
  type PreviousSection,
  type RequestBody,
  type RequestParams,
  type VisitService,
  type VisitServiceChoices,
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
import { FollowUpPlans } from './follow-up-plans.ts';
import { VisitExtrasService } from './visit-extras.service.ts';

@Controller('clinical/visits')
export class VisitExtrasController {
  constructor(
    @Inject(VisitExtrasService) private readonly extras: VisitExtrasService,
    @Inject(FollowUpPlans) private readonly followUps: FollowUpPlans,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalPreviousSection)
  @Get(':id/previous-section/:linkId')
  previousSection(
    @Param() { id, linkId }: RequestParams<typeof clinicalPreviousSection>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PreviousSection> {
    const who = { scope, principal, permissions: this.permissions };
    return this.extras.previousSection(who, id, linkId, request.requestId);
  }

  /** A-09-03: when the patient should come again, kept whether or not it is booked. */
  @RequirePermission('clinical.notes.write')
  @Contract(clinicalFollowUpPlan)
  @Put(':id/follow-up')
  planFollowUp(
    @Param() params: RequestParams<typeof clinicalFollowUpPlan>,
    @Body() body: RequestBody<typeof clinicalFollowUpPlan>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlanFollowUpResult> {
    const who = { scope, principal, permissions: this.permissions };
    return this.followUps.plan(who, params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalServiceChoices)
  @Get(':id/services/choices')
  choices(
    @Param() params: RequestParams<typeof clinicalServiceChoices>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VisitServiceChoices> {
    const who = { scope, principal, permissions: this.permissions };
    return this.extras.choices(who, params.id);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalServiceAdd)
  @HttpCode(200)
  @Post(':id/services')
  add(
    @Param() params: RequestParams<typeof clinicalServiceAdd>,
    @Body() body: RequestBody<typeof clinicalServiceAdd>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VisitService> {
    const who = { scope, principal, permissions: this.permissions };
    return this.extras.add(who, params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalServiceRemove)
  @HttpCode(204)
  @Delete(':id/services/:invoiceLineId')
  remove(
    @Param() { id, invoiceLineId }: RequestParams<typeof clinicalServiceRemove>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    const who = { scope, principal, permissions: this.permissions };
    return this.extras.remove(who, id, invoiceLineId, request.requestId);
  }
}
