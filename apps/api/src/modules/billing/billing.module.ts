// The billing bounded context (spec A-06; slice A-06-02 first): billing settings (currencies per
// branch, cash units, base currency and its lock, limits, expense categories) and the branch's
// billing context; exchange rates (A-06-03); money through @shifa/money. Later slices add prices,
// invoices, cash sessions, receipts and offline cash. It owns the billing tables; the scalar
// settings live in the settings cascade, reached through the settings module's public surface.
// Tenant work through TenantDb (the guard's scope); the clock from identity.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { BillingController } from './billing.controller.ts';
import { BillingContextService } from './context.service.ts';
import { BillingRatesService } from './rates.service.ts';
import { BillingSettingsService } from './settings.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class BillingModule {
  /** `identity`: the registered IdentityModule (CLOCK). */
  static register({ identity }: { identity: Import }): DynamicModule {
    return {
      module: BillingModule,
      imports: [identity],
      controllers: [BillingController],
      providers: [BillingSettingsService, BillingContextService, BillingRatesService],
    };
  }
}
