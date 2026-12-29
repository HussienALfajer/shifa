// Dental plans (spec B-02a; slice B-02-02; docs/architecture/dental-plans.md): treatments planned on
// the chart, priced from the list, offered on paper and answered by the patient. It owns the six
// `dental_` tables; it builds on the clinical module (the chart, documents, who reads them) and on
// billing (the price list, the clinic's limits), and neither imports it: it answers clinical's
// OFFERS_PORT and billing's PLAN_CURRENCIES_PORT, so it is global.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { PLAN_CURRENCIES_PORT } from '../billing/index.ts';
import { OFFERS_PORT } from '../clinical/index.ts';
import { AnswersService } from './answers.service.ts';
import { OffersService } from './offers.service.ts';
import { OffersOver, PlanCurrencies } from './plan-ports.ts';
import { PlanReads } from './plan-reads.ts';
import { PlanWrites } from './plan-writes.ts';
import { PlanAnswersController, PlansController } from './plans.controller.ts';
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
      controllers: [PlansController, PlanAnswersController],
      providers: [
        PlanWrites,
        PlanReads,
        PlansService,
        OffersService,
        AnswersService,
        { provide: OFFERS_PORT, useClass: OffersOver },
        { provide: PLAN_CURRENCIES_PORT, useClass: PlanCurrencies },
      ],
      exports: [OFFERS_PORT, PLAN_CURRENCIES_PORT],
    };
  }
}
