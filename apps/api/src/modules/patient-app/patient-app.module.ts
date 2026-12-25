// The patient-app bounded context (spec A-11b; ADR-0063; slice A-11b-04): what the app reads and changes
// of an account over every clinic it is linked to. It owns `patient_favourite`, `patient_inbox`,
// `patient_health`, `patient_consent_code`, `chart_link_attempt`, `turn_alert`, `release_opening` and
// `app_news`; the session is patient-account's, the bookings are online-booking's, and the papers and
// the history are clinical's.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import { PatientAccountController, PhoneChangeController } from './account.controller.ts';
import { AccountViews } from './account-view.service.ts';
import { AppLinksController, IdentityClaimsController } from './app-links.controller.ts';
import { AppLinksService } from './app-links.service.ts';
import { CheckIns } from './check-ins.service.ts';
import { Consents } from './consents.service.ts';
import { PatientDayController } from './day.controller.ts';
import { AccountDeletionController, WebDeletionController } from './deletion.controller.ts';
import { Deletions } from './deletions.service.ts';
import { Devices } from './devices.service.ts';
import { DoctorSearches } from './doctor-search.service.ts';
import { Families } from './families.service.ts';
import { ConsentController, FamilyController } from './family.controller.ts';
import { Favourites } from './favourites.service.ts';
import { HealthController, PapersController } from './file.controller.ts';
import { FileOpenings } from './file-openings.service.ts';
import { FoundCharts } from './found-charts.service.ts';
import { HealthAnswers } from './health-answers.service.ts';
import { Homes } from './home.service.ts';
import { IdentityChecks } from './identity-checks.service.ts';
import { DevicesController, InboxController } from './inbox.controller.ts';
import { Inboxes } from './inbox.service.ts';
import { LinkBooks } from './link-books.ts';
import { LiveChannels } from './live-channels.service.ts';
import { Papers } from './papers.service.ts';
import { DoctorSearchController, FavouritesController } from './search.controller.ts';
import { WebDeletions } from './web-deletions.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class PatientAppModule {
  static register({
    identity,
    patientAccount,
    onlineBooking,
    publicPage,
  }: {
    identity: Import;
    patientAccount: Import;
    onlineBooking: Import;
    publicPage: Import;
  }): DynamicModule {
    return {
      module: PatientAppModule,
      imports: [identity, patientAccount, onlineBooking, publicPage],
      controllers: [
        PatientAccountController,
        PhoneChangeController,
        AccountDeletionController,
        WebDeletionController,
        FamilyController,
        ConsentController,
        PatientDayController,
        PapersController,
        HealthController,
        InboxController,
        DevicesController,
        DoctorSearchController,
        FavouritesController,
        AppLinksController,
        IdentityClaimsController,
      ],
      providers: [
        AccountViews,
        AppLinksService,
        CheckIns,
        Consents,
        Deletions,
        Devices,
        DoctorSearches,
        Families,
        Favourites,
        FileOpenings,
        FoundCharts,
        HealthAnswers,
        Homes,
        IdentityChecks,
        Inboxes,
        LinkBooks,
        LiveChannels,
        Papers,
        WebDeletions,
      ],
    };
  }
}
