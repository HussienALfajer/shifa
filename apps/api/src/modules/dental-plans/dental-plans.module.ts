// Dental plans (spec B-02a; slice B-02-02; docs/architecture/dental-plans.md): treatments planned on
// the chart, priced from the list, offered on paper and answered by the patient, at the clinic or in their app. It owns the eight
// `dental_` tables; it builds on the clinical module (the chart, documents, releases, who reads them), on
// billing (the price list, the clinic's limits) and on appointments, and none imports it: it answers
// clinical's OFFERS_PORT and PLAN_PAPERS_PORT, appointments' PLAN_BOOKING_PORT and billing's
// PLAN_CURRENCIES_PORT, so it is global.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { PLAN_BOOKING_PORT } from '../appointments/index.ts';
import { PLAN_CURRENCIES_PORT } from '../billing/index.ts';
import { OFFERS_PORT, PLAN_PAPERS_PORT } from '../clinical/index.ts';
import { AnswersService } from './answers.service.ts';
import { AppAnswers } from './app-answers.service.ts';
import { OffersService } from './offers.service.ts';
import { PlanBookings } from './plan-booking.service.ts';
import { PlanDeskService } from './plan-desk.service.ts';
import { PlanPapers } from './plan-papers.ts';
import { OffersOver, PlanCurrencies } from './plan-ports.ts';
import { PlanReads } from './plan-reads.ts';
import { PlanReleaseService } from './plan-release.service.ts';
import { PlanWrites } from './plan-writes.ts';
import { PlanAnswersController, PlanDeskController, PlansController } from './plans.controller.ts';
import { PlansService } from './plans.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class DentalPlansModule {
  /** `identity`: the registered IdentityModule (CLOCK, ClinicalHashKey). */
  static register({ identity }: { identity: Import }): DynamicModule {
    return {
      module: DentalPlansModule,
      global: true,
      imports: [identity],
      controllers: [PlansController, PlanAnswersController, PlanDeskController],
      providers: [
        PlanWrites,
        PlanReads,
        PlansService,
        OffersService,
        AnswersService,
        AppAnswers,
        PlanReleaseService,
        PlanDeskService,
        { provide: OFFERS_PORT, useClass: OffersOver },
        { provide: PLAN_PAPERS_PORT, useClass: PlanPapers },
        { provide: PLAN_BOOKING_PORT, useClass: PlanBookings },
        { provide: PLAN_CURRENCIES_PORT, useClass: PlanCurrencies },
      ],
      exports: [OFFERS_PORT, PLAN_BOOKING_PORT, PLAN_PAPERS_PORT, PLAN_CURRENCIES_PORT, AppAnswers],
    };
  }
}
