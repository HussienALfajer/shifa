// The clinic's home page (spec A-13; slice A-13-02): one read over what other contexts own, through
// their public surfaces (the queue, appointments and messaging modules are global). It has no table.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { HomeController } from './home.controller.ts';
import { HomeService } from './home.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class HomeModule {
  /** `identity`: the registered IdentityModule (CLOCK). */
  static register({ identity }: { identity: Import }): DynamicModule {
    return {
      module: HomeModule,
      imports: [identity],
      controllers: [HomeController],
      providers: [HomeService],
    };
  }
}
