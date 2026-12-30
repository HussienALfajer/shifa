// Dental plans (spec B-02a; slice B-02-02; docs/architecture/dental-plans.md): treatments planned on
// the chart, priced from the list, offered on paper and answered by the patient, at the clinic or in their app. It owns the
// `dental_` tables of the plans and of what was done and charged (B-02-07); it builds on the clinical module (the chart, documents, releases, who reads them), on
// billing (the price list, the clinic's limits) and on appointments, and none imports it: it answers
// clinical's OFFERS_PORT, CONSENTS_PORT (the consents of B-02-09) and PLAN_PAPERS_PORT, appointments' PLAN_BOOKING_PORT and billing's
// PLAN_CURRENCIES_PORT, and since B-02-07 clinical's TREATMENT_WORK_PORT and billing's
// TREATMENT_LINES_PORT, so it is global.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { PLAN_BOOKING_PORT } from '../appointments/index.ts';
import { PLAN_CURRENCIES_PORT, TREATMENT_LINES_PORT } from '../billing/index.ts';
import {
  CONSENTS_PORT,
  OFFERS_PORT,
  PLAN_PAPERS_PORT,
  TREATMENT_WORK_PORT,
} from '../clinical/index.ts';
import { PUBLISHED_CONTENT } from '../clinical-lists/index.ts';
import { AgreementsService } from './agreements.service.ts';
import { AnswersService } from './answers.service.ts';
import { AppAnswers } from './app-answers.service.ts';
import { ConsentPageService } from './consent-page.service.ts';
import { ConsentsOver } from './consent-ports.ts';
import { ConsentReads } from './consent-reads.ts';
import { ConsentSigning } from './consent-signing.service.ts';
import { CONSENT_TEXT_LISTS, type ConsentTextLists, ConsentTexts } from './consent-texts.ts';
import { ConsentWrites } from './consent-writes.ts';
import { ConsentPageController, ConsentsController } from './consents.controller.ts';
import { ConsentsService } from './consents.service.ts';
import { HeldLines } from './held-lines.ts';
import { OffersService } from './offers.service.ts';
import { PlanBookings } from './plan-booking.service.ts';
import { PlanDeskService } from './plan-desk.service.ts';
import { PlanPapers } from './plan-papers.ts';
import { OffersOver, PlanCurrencies } from './plan-ports.ts';
import { PlanReads } from './plan-reads.ts';
import { PlanReleaseService } from './plan-release.service.ts';
import { PlanStopsService } from './plan-stops.service.ts';
import { PlanWrites } from './plan-writes.ts';
import { PlanAnswersController, PlanDeskController, PlansController } from './plans.controller.ts';
import { PlansService } from './plans.service.ts';
import { ReviewsController } from './reviews.controller.ts';
import { ReviewsService } from './reviews.service.ts';
import { TreatmentWorks } from './treatment-work.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class DentalPlansModule {
  /** `identity`: the registered IdentityModule (CLOCK, ClinicalHashKey). */
  static register({
    identity,
    consentTexts = PUBLISHED_CONTENT.consentTexts,
  }: {
    identity: Import;
    /** Shifa's own texts of consents, by version (tests add their own). */
    consentTexts?: ConsentTextLists | undefined;
  }): DynamicModule {
    return {
      module: DentalPlansModule,
      global: true,
      imports: [identity],
      controllers: [
        PlansController,
        PlanAnswersController,
        PlanDeskController,
        ReviewsController,
        ConsentsController,
        ConsentPageController,
      ],
      providers: [
        PlanWrites,
        PlanReads,
        PlansService,
        OffersService,
        AgreementsService,
        AnswersService,
        AppAnswers,
        PlanReleaseService,
        PlanDeskService,
        PlanStopsService,
        ReviewsService,
        { provide: CONSENT_TEXT_LISTS, useValue: consentTexts },
        ConsentTexts,
        ConsentWrites,
        ConsentReads,
        ConsentsService,
        ConsentSigning,
        ConsentPageService,
        { provide: OFFERS_PORT, useClass: OffersOver },
        { provide: CONSENTS_PORT, useClass: ConsentsOver },
        { provide: PLAN_PAPERS_PORT, useClass: PlanPapers },
        { provide: PLAN_BOOKING_PORT, useClass: PlanBookings },
        { provide: PLAN_CURRENCIES_PORT, useClass: PlanCurrencies },
        { provide: TREATMENT_LINES_PORT, useClass: HeldLines },
        { provide: TREATMENT_WORK_PORT, useClass: TreatmentWorks },
      ],
      exports: [
        OFFERS_PORT,
        CONSENTS_PORT,
        PLAN_BOOKING_PORT,
        PLAN_PAPERS_PORT,
        PLAN_CURRENCIES_PORT,
        TREATMENT_LINES_PORT,
        TREATMENT_WORK_PORT,
        AppAnswers,
      ],
    };
  }
}
