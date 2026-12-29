// The dental plans of a patient (spec B-02a, Permissions; slice B-02-02). Reading is of who reads the
// chart; writing also needs the clinic's `pack.dental`, and which dentist writes which plan is decided
// in the service (plan-access.ts). The patient's answer is billing's side of it, for reception too.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, Query } from '@nestjs/common';
import {
  billingPlanAnswer,
  clinicalDentalServices,
  clinicalPatientPlans,
  clinicalPlanDiscard,
  clinicalPlanMake,
  clinicalPlanOffer,
  clinicalPlanPaper,
  clinicalPlanSave,
  clinicalPlanStop,
  clinicalPlanTakeOver,
  type DentalPlan,
  type OfferPreview,
  type PatientPlans,
  type PlanAnswered,
  type PlanTreatments,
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
  RequireEntitlement,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { DENTAL_PACK } from '../clinical/index.ts';
import { AnswersService } from './answers.service.ts';
import { OffersService } from './offers.service.ts';
import { PlanReads } from './plan-reads.ts';
import { PlansService } from './plans.service.ts';

@Controller('clinical')
export class PlansController {
  constructor(
    @Inject(PlanReads) private readonly reads: PlanReads,
    @Inject(PlansService) private readonly plans: PlansService,
    @Inject(OffersService) private readonly offers: OffersService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal) {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('clinical.notes.view')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(clinicalDentalServices)
  @Get('dental-services')
  services(
    @Query() query: RequestQuery<typeof clinicalDentalServices>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<PlanTreatments> {
    return this.reads.services(this.#who(scope, principal), query.branchId);
  }

  @RequirePermission('clinical.notes.view')
  @Contract(clinicalPatientPlans)
  @Get('patients/:id/plans')
  patient(
    @Param() params: RequestParams<typeof clinicalPatientPlans>,
    @Query() query: RequestQuery<typeof clinicalPatientPlans>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientPlans> {
    const who = this.#who(scope, principal);
    return this.reads.patient(who, params.id, query.branchId, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(clinicalPlanMake)
  @Post('patients/:id/plans')
  make(
    @Param() params: RequestParams<typeof clinicalPlanMake>,
    @Body() body: RequestBody<typeof clinicalPlanMake>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DentalPlan> {
    return this.plans.make(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(clinicalPlanSave)
  @Put('plans/:id')
  save(
    @Param() params: RequestParams<typeof clinicalPlanSave>,
    @Body() body: RequestBody<typeof clinicalPlanSave>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DentalPlan> {
    return this.plans.save(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(clinicalPlanDiscard)
  @HttpCode(200)
  @Post('plans/:id/draft/discard')
  discard(
    @Param() params: RequestParams<typeof clinicalPlanDiscard>,
    @Body() body: RequestBody<typeof clinicalPlanDiscard>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DentalPlan> {
    return this.plans.discard(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(clinicalPlanTakeOver)
  @HttpCode(200)
  @Post('plans/:id/take-over')
  takeOver(
    @Param() params: RequestParams<typeof clinicalPlanTakeOver>,
    @Body() body: RequestBody<typeof clinicalPlanTakeOver>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DentalPlan> {
    return this.plans.takeOver(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(clinicalPlanOffer)
  @HttpCode(200)
  @Post('plans/:id/offer')
  offer(
    @Param() params: RequestParams<typeof clinicalPlanOffer>,
    @Body() body: RequestBody<typeof clinicalPlanOffer>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DentalPlan> {
    return this.offers.offer(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(clinicalPlanStop)
  @HttpCode(200)
  @Post('plans/:id/stop')
  stop(
    @Param() params: RequestParams<typeof clinicalPlanStop>,
    @Body() body: RequestBody<typeof clinicalPlanStop>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DentalPlan> {
    return this.plans.stop(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(clinicalPlanPaper)
  @Get('plans/:id/paper')
  paper(
    @Param() params: RequestParams<typeof clinicalPlanPaper>,
    @Query() query: RequestQuery<typeof clinicalPlanPaper>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<OfferPreview> {
    const who = this.#who(scope, principal);
    return this.offers.preview(who, params.id, query.day, request.requestId);
  }
}

@Controller('billing/plans')
export class PlanAnswersController {
  constructor(
    @Inject(AnswersService) private readonly answers: AnswersService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('dental.plans.accept')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(billingPlanAnswer)
  @HttpCode(200)
  @Post(':id/answers')
  answer(
    @Param() params: RequestParams<typeof billingPlanAnswer>,
    @Body() body: RequestBody<typeof billingPlanAnswer>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlanAnswered> {
    const who = { scope, principal, permissions: this.permissions };
    return this.answers.answer(who, params.id, body, request.requestId);
  }
}
