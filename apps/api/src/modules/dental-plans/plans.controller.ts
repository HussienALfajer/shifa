// The dental plans of a patient (spec B-02a, Permissions; slice B-02-02). Reading is of who reads the
// chart; writing also needs the clinic's `pack.dental`, and which dentist writes which plan is decided
// in the service (plan-access.ts). The patient's answer is billing's side of it, for reception too, and
// so are the offered plans and what came from the app (B-02-04).
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, Query } from '@nestjs/common';
import {
  type AnswerHandled,
  type AppAnswers,
  billingPatientPlans,
  billingPlanAccount,
  billingPlanAgreement,
  billingPlanAnswer,
  billingPlanAnswerHandled,
  billingPlanAnswers,
  billingPlanStop,
  billingPlanStopPreview,
  billingReviewEnd,
  billingReviews,
  clinicalDentalServices,
  clinicalPatientPlans,
  clinicalPlanDiscard,
  clinicalPlanMake,
  clinicalPlanOffer,
  clinicalPlanPaper,
  clinicalPlanReleasePreview,
  clinicalPlanSave,
  clinicalPlanSend,
  clinicalPlanStop,
  clinicalPlanTakeOver,
  clinicalPlanWithdraw,
  type DentalPlan,
  type DeskPlans,
  type OfferPreview,
  type PatientPlans,
  type PlanAccount,
  type PlanAgreed,
  type PlanAnswered,
  type PlanCopy,
  type PlanRelease,
  type PlanStoppedCharged,
  type PlanTreatments,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type ReviewDone,
  type Reviews,
  type StopPreview,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequireAnyPermission,
  RequireEntitlement,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { DENTAL_PACK } from '../clinical/index.ts';
import { AgreementsService } from './agreements.service.ts';
import { AnswersService } from './answers.service.ts';
import { OffersService } from './offers.service.ts';
import { PlanDeskService } from './plan-desk.service.ts';
import { PlanReads } from './plan-reads.ts';
import { PlanReleaseService } from './plan-release.service.ts';
import { PlanStopsService } from './plan-stops.service.ts';
import { PlansService } from './plans.service.ts';
import { ReviewsService } from './reviews.service.ts';

@Controller('clinical')
export class PlansController {
  constructor(
    @Inject(PlanReads) private readonly reads: PlanReads,
    @Inject(PlansService) private readonly plans: PlansService,
    @Inject(OffersService) private readonly offers: OffersService,
    @Inject(PlanReleaseService) private readonly releases: PlanReleaseService,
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

  @RequirePermission('clinical.release')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(clinicalPlanReleasePreview)
  @Get('plans/:id/release/preview')
  releasePreview(
    @Param() params: RequestParams<typeof clinicalPlanReleasePreview>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlanCopy> {
    return this.releases.preview(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('clinical.release')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(clinicalPlanSend)
  @Put('plans/:id/release')
  send(
    @Param() params: RequestParams<typeof clinicalPlanSend>,
    @Body() body: RequestBody<typeof clinicalPlanSend>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlanRelease> {
    return this.releases.send(this.#who(scope, principal), params.id, body, request.requestId);
  }

  /** The owner, known by the settings' key, in the stead of a dentist who cannot (OD-293); no pack needed. */
  @RequireAnyPermission('clinical.release', 'clinic.settings.manage')
  @Contract(clinicalPlanWithdraw)
  @HttpCode(200)
  @Post('plans/:id/release/withdraw')
  withdraw(
    @Param() params: RequestParams<typeof clinicalPlanWithdraw>,
    @Body() body: RequestBody<typeof clinicalPlanWithdraw>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlanRelease> {
    return this.releases.withdraw(this.#who(scope, principal), params.id, body, request.requestId);
  }
}

@Controller('billing/plans')
export class PlanAnswersController {
  constructor(
    @Inject(AnswersService) private readonly answers: AnswersService,
    @Inject(AgreementsService) private readonly agreements: AgreementsService,
    @Inject(PlanStopsService) private readonly stops: PlanStopsService,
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

  @RequirePermission('billing.charge')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(billingPlanAgreement)
  @HttpCode(200)
  @Post(':id/agreement')
  agree(
    @Param() params: RequestParams<typeof billingPlanAgreement>,
    @Body() body: RequestBody<typeof billingPlanAgreement>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlanAgreed> {
    const who = { scope, principal, permissions: this.permissions };
    return this.agreements.agree(who, params.id, body, request.requestId);
  }

  /** What is on invoices is read and collected without the pack too. */
  @RequirePermission('billing.view')
  @Contract(billingPlanAccount)
  @Get(':id/account')
  account(
    @Param() params: RequestParams<typeof billingPlanAccount>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlanAccount> {
    const who = { scope, principal, permissions: this.permissions };
    return this.agreements.account(who, params.id, request.requestId);
  }

  @RequirePermission('billing.void')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(billingPlanStopPreview)
  @HttpCode(200)
  @Post(':id/stop/preview')
  previewStop(
    @Param() params: RequestParams<typeof billingPlanStopPreview>,
    @Body() body: RequestBody<typeof billingPlanStopPreview>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<StopPreview> {
    const who = { scope, principal, permissions: this.permissions };
    return this.stops.preview(who, params.id, body, request.requestId);
  }

  @RequirePermission('billing.void')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(billingPlanStop)
  @HttpCode(200)
  @Post(':id/stop')
  stop(
    @Param() params: RequestParams<typeof billingPlanStop>,
    @Body() body: RequestBody<typeof billingPlanStop>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlanStoppedCharged> {
    const who = { scope, principal, permissions: this.permissions };
    return this.stops.stop(who, params.id, body, request.requestId);
  }
}

@Controller('billing')
export class PlanDeskController {
  constructor(
    @Inject(PlanDeskService) private readonly desk: PlanDeskService,
    @Inject(ReviewsService) private readonly reviews: ReviewsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal) {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('dental.plans.view')
  @Contract(billingPatientPlans)
  @Get('patients/:id/plans')
  patient(
    @Param() params: RequestParams<typeof billingPatientPlans>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DeskPlans> {
    return this.desk.patient(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('dental.plans.accept')
  @Contract(billingPlanAnswers)
  @Get('plan-answers')
  answers(
    @Query() query: RequestQuery<typeof billingPlanAnswers>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppAnswers> {
    return this.desk.answers(this.#who(scope, principal), query.branchId, request.requestId);
  }

  @RequirePermission('dental.plans.accept')
  @Contract(billingPlanAnswerHandled)
  @HttpCode(200)
  @Post('plan-answers/:id/handled')
  handled(
    @Param() params: RequestParams<typeof billingPlanAnswerHandled>,
    @Body() body: RequestBody<typeof billingPlanAnswerHandled>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<AnswerHandled> {
    return this.desk.handled(this.#who(scope, principal), params.id, body.commandId);
  }

  @RequirePermission('billing.charge')
  @Contract(billingReviews)
  @Get('reviews')
  waiting(
    @Query() query: RequestQuery<typeof billingReviews>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Reviews> {
    return this.reviews.list(this.#who(scope, principal), query.branchId, request.requestId);
  }

  @RequirePermission('billing.charge')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(billingReviewEnd)
  @HttpCode(200)
  @Post('reviews/:id/end')
  end(
    @Param() params: RequestParams<typeof billingReviewEnd>,
    @Body() body: RequestBody<typeof billingReviewEnd>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ReviewDone> {
    return this.reviews.end(this.#who(scope, principal), params.id, body, request.requestId);
  }
}
