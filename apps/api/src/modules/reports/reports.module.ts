// Reports, the doctors' statements and the reports made into files (spec A-12). It reads other
// contexts' tables and owns the calls about installments, the statements and their payouts, and
// `report_file`. The files' store and the PDF renderer are the files and print modules' (global).
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { PayoutsService } from './payouts.service.ts';
import { ReportFileJob } from './report-file-job.ts';
import { ReportFilesController } from './report-files.controller.ts';
import { ReportFilesService } from './report-files.service.ts';
import { ReportReads } from './report-reads.ts';
import { ExcelReportWriter, REPORT_WRITER } from './report-writer.ts';
import { ReportsController } from './reports.controller.ts';
import { ReportsService } from './reports.service.ts';
import { StatementsController } from './statements.controller.ts';
import { StatementsService } from './statements.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class ReportsModule {
  /** `identity`: the registered IdentityModule (CLOCK). */
  static register({ identity }: { identity: Import }): DynamicModule {
    return {
      module: ReportsModule,
      imports: [identity],
      // `/reports/files` before `/reports/:key`.
      controllers: [ReportFilesController, ReportsController, StatementsController],
      providers: [
        ReportReads,
        ReportsService,
        StatementsService,
        PayoutsService,
        ReportFilesService,
        ReportFileJob,
        { provide: REPORT_WRITER, useClass: ExcelReportWriter },
      ],
      // For the sweep of what is made in the background (the exports module).
      exports: [ReportFileJob],
    };
  }
}
