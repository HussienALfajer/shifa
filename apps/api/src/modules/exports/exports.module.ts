// The clinic's full export (spec A-12 criteria 31–42, 59, 60; slice A-12-04). It reads every table the
// export's decisions name (@shifa/db) and owns `clinic_export` and `clinic_export_part`. The storage
// is the files module's (global).
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { ExportCleaner } from './export-cleaner.ts';
import { DEFAULT_PACE, EXPORT_PACE, ExportJob } from './export-job.ts';
import { ExportsController } from './exports.controller.ts';
import { ExportsService } from './exports.service.ts';
import { MadeFilesSweep } from './made-files-sweep.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class ExportsModule {
  /** `identity`: the registered IdentityModule (CLOCK, IdentityProof); `reports`: its file job. */
  static register({ identity, reports }: { identity: Import; reports: Import }): DynamicModule {
    return {
      module: ExportsModule,
      imports: [identity, reports],
      controllers: [ExportsController],
      providers: [
        ExportsService,
        ExportJob,
        ExportCleaner,
        MadeFilesSweep,
        { provide: EXPORT_PACE, useValue: { ...DEFAULT_PACE } },
      ],
    };
  }
}
