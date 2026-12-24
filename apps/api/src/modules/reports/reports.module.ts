// Financial and activity reports (spec A-12). Reads other contexts' tables, owns the calls about
// installments only.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { ReportsController } from './reports.controller.ts';
import { ReportsService } from './reports.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class ReportsModule {
  /** `identity`: the registered IdentityModule (CLOCK). */
  static register({ identity }: { identity: Import }): DynamicModule {
    return {
      module: ReportsModule,
      imports: [identity],
      controllers: [ReportsController],
      providers: [ReportsService],
    };
  }
}
