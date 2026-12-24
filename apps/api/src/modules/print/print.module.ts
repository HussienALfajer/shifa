// What a clinic prints with (spec A-08 criteria 28–31, 51, 53; slice A-08-02): the letterhead, the
// layouts by version and each doctor's own print profile. It owns those four tables; the pictures
// are the files module's (`StoredFiles`, global). The clock is identity's. Global (A-08-04): the
// clinical module makes PDFs with its renderer, billing prints with its branding.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { PDF_SERVICE, PdfRenderer, type PdfService } from './pdf-renderer.ts';
import { PrintBranding } from './print-branding.ts';
import { PrintProfileController } from './print-profile.controller.ts';
import { PrintProfileService } from './print-profile.service.ts';
import { PrintSettingsController } from './print-settings.controller.ts';
import { PrintSettingsService } from './print-settings.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class PrintModule {
  /** `pdf`: the PDF service; without one documents are printed by the browser alone. */
  static register({
    identity,
    pdf,
  }: {
    identity: Import;
    pdf?: PdfService['config'];
  }): DynamicModule {
    return {
      module: PrintModule,
      global: true,
      imports: [identity],
      controllers: [PrintSettingsController, PrintProfileController],
      providers: [
        PrintSettingsService,
        PrintProfileService,
        PrintBranding,
        PdfRenderer,
        { provide: PDF_SERVICE, useValue: { config: pdf } satisfies PdfService },
      ],
      exports: [PrintBranding, PdfRenderer],
    };
  }
}
