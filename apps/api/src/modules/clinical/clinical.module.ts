// The clinical bounded context (spec A-07; slice A-07-02 first): visits and their note drafts, a
// versioned response to a template of @shifa/clinical-templates. It owns the clinical tables; the
// queue opens a visit through this module's surface in its own transaction, charts go through the
// patients module, appointments, types and branches through theirs. Tenant work through TenantDb
// (the guard's scope); the clock from identity. Global: it provides the realtime module's
// VISIT_CHANNELS_PORT, the appointments module's FOLLOW_UP_PORT, billing's VISIT_INVOICES_PORT and
// messaging's UNBOOKED_FOLLOW_UPS_PORT. The dental plans build on it (B-02-02), and provide its
// OFFERS_PORT and PLAN_PAPERS_PORT.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { FOLLOW_UP_PORT } from '../appointments/index.ts';
import { VISIT_INVOICES_PORT } from '../billing/index.ts';
import { type ClinicalContent, PUBLISHED_CONTENT } from '../clinical-lists/index.ts';
import { UNBOOKED_FOLLOW_UPS_PORT } from '../messaging/index.ts';
import { VISIT_CHANNELS_PORT } from '../realtime/index.ts';
import { AppPapers } from './app-papers.ts';
import { AttachmentViews } from './attachment-views.ts';
import { AttachmentsController } from './attachments.controller.ts';
import { AttachmentsService } from './attachments.service.ts';
import { BundlesController, VisitBundlesController } from './bundles.controller.ts';
import { BundlesService } from './bundles.service.ts';
import { ChartController } from './chart.controller.ts';
import { ChartService } from './chart.service.ts';
import { ClinicDrugsService } from './clinic-drugs.service.ts';
import { ClinicalSettingsController } from './clinical-settings.controller.ts';
import { ClinicalSettingsService } from './clinical-settings.service.ts';
import { DENTAL_DIAGNOSIS_LISTS } from './dental-diagnosis-list.ts';
import { DentalFavouritesService } from './dental-favourites.service.ts';
import { DiagnosesController, DiagnosisFavouritesController } from './diagnoses.controller.ts';
import { DiagnosesService } from './diagnoses.service.ts';
import { DIAGNOSIS_LISTS } from './diagnosis-list.ts';
import { DocumentPictures } from './document-paper.ts';
import { DocumentPdfs } from './document-pdfs.ts';
import { DocumentsController } from './documents.controller.ts';
import { DocumentsService } from './documents.service.ts';
import { DrugFavouritesService } from './drug-favourites.service.ts';
import { DRUG_LISTS } from './drug-list.ts';
import { DrugFavouritesController, DrugsController } from './drugs.controller.ts';
import { DrugsService, REPORT_WORDING_LISTS, RX_TEMPLATE_LISTS } from './drugs.service.ts';
import { FollowUpPlans } from './follow-up-plans.ts';
import { FollowUps } from './follow-ups.ts';
import { HistoryController } from './history.controller.ts';
import { HistoryService } from './history.service.ts';
import { ALLERGEN_LISTS } from './history-input.ts';
import { IssuingService } from './issuing.service.ts';
import { NoteService } from './note.service.ts';
import { PATIENT_APP_SINCE, PatientApp } from './patient-app.ts';
import { PatientAppSettingsService } from './patient-app-settings.service.ts';
import { PhrasesController } from './phrases.controller.ts';
import { PHRASE_LISTS, PhrasesService } from './phrases.service.ts';
import { PrescriptionsController, RxTemplatesController } from './prescriptions.controller.ts';
import { PrescriptionsService } from './prescriptions.service.ts';
import { PrintingService } from './printing.service.ts';
import { PrintsController } from './prints.controller.ts';
import { ProblemsService } from './problems.service.ts';
import { IssueRelease } from './release-views.ts';
import { PatientAppSettingsController, ReleasesController } from './releases.controller.ts';
import { ReleasesService } from './releases.service.ts';
import { ReportAddresseesController, ReportsController } from './reports.controller.ts';
import { ReportsService } from './reports.service.ts';
import { AllergyChecks } from './rx-safety.ts';
import { RxTemplatesService } from './rx-templates.service.ts';
import { SigningController } from './signing.controller.ts';
import { SigningService } from './signing.service.ts';
import { DentalFavouritesController, TeethController } from './teeth.controller.ts';
import { TeethService } from './teeth.service.ts';
import { TeethPapersController } from './teeth-papers.controller.ts';
import { TeethPrintService } from './teeth-print.service.ts';
import { TeethReleaseService } from './teeth-release.service.ts';
import { TodaysPapersService } from './todays-papers.service.ts';
import { ToldByPatient } from './told-by-patient.ts';
import { UnbookedFollowUps } from './unbooked-follow-ups-port.ts';
import { UnsignedService } from './unsigned.service.ts';
import { VisitBundlesService } from './visit-bundles.service.ts';
import { VisitChannels } from './visit-channels.ts';
import { VisitExtrasController } from './visit-extras.controller.ts';
import { VisitExtrasService } from './visit-extras.service.ts';
import { VisitInvoices } from './visit-invoices.ts';
import { VisitsController } from './visits.controller.ts';
import { VisitsService } from './visits.service.ts';
import { VITAL_RANGE_VERSIONS } from './vital-ranges.ts';
import { VitalsController } from './vitals.controller.ts';
import { VitalsService } from './vitals.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class ClinicalModule {
  /**
   * `identity`: the registered IdentityModule (CLOCK, ClinicalHashKey). `content`: the versions of
   * the platform's clinical lists, production's by default (tests add their own). `patientAppSince`:
   * the day the patient app goes live; unset, nothing appears by itself.
   */
  static register({
    identity,
    content = PUBLISHED_CONTENT,
    patientAppSince,
  }: {
    identity: Import;
    content?: ClinicalContent | undefined;
    patientAppSince?: string | undefined;
  }): DynamicModule {
    return {
      module: ClinicalModule,
      global: true,
      imports: [identity],
      controllers: [
        SigningController,
        VisitsController,
        VitalsController,
        ClinicalSettingsController,
        DiagnosesController,
        DiagnosisFavouritesController,
        ChartController,
        HistoryController,
        VisitExtrasController,
        PhrasesController,
        AttachmentsController,
        DrugsController,
        DrugFavouritesController,
        PrescriptionsController,
        RxTemplatesController,
        PrintsController,
        DocumentsController,
        ReportsController,
        ReportAddresseesController,
        BundlesController,
        VisitBundlesController,
        ReleasesController,
        PatientAppSettingsController,
        TeethController,
        TeethPapersController,
        DentalFavouritesController,
      ],
      providers: [
        VisitsService,
        NoteService,
        VitalsService,
        ClinicalSettingsService,
        DiagnosesService,
        ProblemsService,
        ChartService,
        HistoryService,
        VisitExtrasService,
        FollowUpPlans,
        SigningService,
        UnsignedService,
        PhrasesService,
        AttachmentViews,
        AttachmentsService,
        DrugsService,
        DrugFavouritesService,
        ClinicDrugsService,
        AllergyChecks,
        PrescriptionsService,
        RxTemplatesService,
        IssuingService,
        DocumentsService,
        DocumentPictures,
        DocumentPdfs,
        PrintingService,
        TodaysPapersService,
        ReportsService,
        BundlesService,
        VisitBundlesService,
        PatientApp,
        PatientAppSettingsService,
        IssueRelease,
        ReleasesService,
        ToldByPatient,
        AppPapers,
        TeethService,
        TeethPrintService,
        TeethReleaseService,
        DentalFavouritesService,
        { provide: PATIENT_APP_SINCE, useValue: patientAppSince ?? null },
        { provide: ALLERGEN_LISTS, useValue: content.allergens },
        { provide: VITAL_RANGE_VERSIONS, useValue: content.vitalRanges },
        { provide: DIAGNOSIS_LISTS, useValue: content.diagnoses },
        { provide: PHRASE_LISTS, useValue: content.phrases },
        { provide: DRUG_LISTS, useValue: content.drugs },
        { provide: RX_TEMPLATE_LISTS, useValue: content.rxTemplates },
        { provide: REPORT_WORDING_LISTS, useValue: content.reportWording },
        { provide: DENTAL_DIAGNOSIS_LISTS, useValue: content.dentalDiagnoses },
        { provide: VISIT_CHANNELS_PORT, useClass: VisitChannels },
        { provide: FOLLOW_UP_PORT, useClass: FollowUps },
        { provide: VISIT_INVOICES_PORT, useClass: VisitInvoices },
        { provide: UNBOOKED_FOLLOW_UPS_PORT, useClass: UnbookedFollowUps },
      ],
      exports: [
        VISIT_CHANNELS_PORT,
        FOLLOW_UP_PORT,
        VISIT_INVOICES_PORT,
        UNBOOKED_FOLLOW_UPS_PORT,
        ToldByPatient,
        AppPapers,
        DocumentPictures,
        DocumentPdfs,
      ],
    };
  }
}
