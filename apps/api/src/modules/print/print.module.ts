// What a clinic prints with (spec A-08 criteria 28–31, 51, 53; slice A-08-02): the letterhead, the
// layouts by version and each doctor's own print profile. It owns those four tables; the pictures
// are the files module's (`StoredFiles`, global). The clock is identity's.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { PrintProfileController } from './print-profile.controller.ts';
import { PrintProfileService } from './print-profile.service.ts';
import { PrintSettingsController } from './print-settings.controller.ts';
import { PrintSettingsService } from './print-settings.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class PrintModule {
  static register({ identity }: { identity: Import }): DynamicModule {
    return {
      module: PrintModule,
      imports: [identity],
      controllers: [PrintSettingsController, PrintProfileController],
      providers: [PrintSettingsService, PrintProfileService],
    };
  }
}
