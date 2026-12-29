// The billing bounded context (spec A-06; slice A-06-02 first): billing settings (currencies per
// branch, cash units, base currency and its lock, limits, expense categories) and the branch's
// billing context; exchange rates (A-06-03); the price list (A-06-04a; the appointment type's
// default service through the scheduling module's surface); money through @shifa/money. Invoices
// (A-06-04b), cash sessions (A-06-05), payments and receipts (A-06-06); deposits, credit, refunds, installment plans, the patient's
// balance and commission rules (A-06-07); offline cash later. It owns the billing tables; the scalar
// settings live in the settings cascade, reached through the settings module's public surface.
// Tenant work through TenantDb (the guard's scope); the clock from identity.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { INSTALLMENTS_PORT } from '../messaging/index.ts';
import { BillingController } from './billing.controller.ts';
import { BillingCommissionController } from './commission.controller.ts';
import { BillingCommissionService } from './commission.service.ts';
import { BillingContextService } from './context.service.ts';
import { BillingDentalServicesController } from './dental-services.controller.ts';
import { BillingDentalServicesService } from './dental-services.service.ts';
import { BillingExpensePhotoController } from './expense-photo.controller.ts';
import { BillingExpensePhotoService } from './expense-photo.service.ts';
import { installmentReminders } from './installment-reminders.ts';
import { BillingInvoiceActionsService } from './invoice-actions.service.ts';
import { BillingInvoicesController } from './invoices.controller.ts';
import { BillingInvoicesService } from './invoices.service.ts';
import { BillingPatientBalanceController } from './patient-balance.controller.ts';
import { BillingPatientBalanceService } from './patient-balance.service.ts';
import { BillingPaymentsController } from './payments.controller.ts';
import { BillingPaymentsService } from './payments.service.ts';
import { BillingPlansController } from './plans.controller.ts';
import { BillingPlansService } from './plans.service.ts';
import { BillingRatesService } from './rates.service.ts';
import { BillingReceiptsService } from './receipts.service.ts';
import { BillingRefundsController } from './refunds.controller.ts';
import { BillingRefundsService } from './refunds.service.ts';
import { BillingServicesController } from './services.controller.ts';
import { BillingServicesService } from './services.service.ts';
import { BillingSessionCloseService } from './session-close.service.ts';
import { BillingSessionDayService } from './session-day.service.ts';
import { BillingSessionsController } from './sessions.controller.ts';
import { BillingSessionsService } from './sessions.service.ts';
import { BillingSettingsService } from './settings.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class BillingModule {
  /** `identity`: the registered IdentityModule (CLOCK). */
  static register({ identity }: { identity: Import }): DynamicModule {
    return {
      module: BillingModule,
      // INSTALLMENTS_PORT is the messaging module's: it cannot import this one.
      global: true,
      exports: [INSTALLMENTS_PORT],
      imports: [identity],
      controllers: [
        BillingController,
        BillingServicesController,
        BillingDentalServicesController,
        BillingInvoicesController,
        BillingSessionsController,
        BillingExpensePhotoController,
        BillingPaymentsController,
        BillingRefundsController,
        BillingPlansController,
        BillingPatientBalanceController,
        BillingCommissionController,
      ],
      providers: [
        BillingSessionsService,
        BillingSessionCloseService,
        BillingSessionDayService,
        BillingExpensePhotoService,
        BillingInvoicesService,
        BillingInvoiceActionsService,
        BillingPaymentsService,
        BillingRefundsService,
        BillingPlansService,
        BillingPatientBalanceService,
        BillingCommissionService,
        BillingReceiptsService,
        BillingSettingsService,
        BillingContextService,
        BillingRatesService,
        BillingServicesService,
        BillingDentalServicesService,
        { provide: INSTALLMENTS_PORT, useValue: installmentReminders },
      ],
    };
  }
}
