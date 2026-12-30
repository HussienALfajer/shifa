// The patient-app bounded context (spec A-11b; ADR-0063; slice A-11b-04): what the app reads and changes
// of an account over every clinic it is linked to, and the news it sends. It owns `patient_favourite`,
// `patient_consent_code`, `patient_try`, `chart_link_attempt` and `release_opening`; the session, the devices, the inbox and the health answers are patient-account's, the bookings
// online-booking's, the turn's alerts the queue's, and the papers and the history clinical's.
import { type DynamicModule, Module, type ModuleMetadata } from '@nestjs/common';
import {
  PatientAccountController,
  PhoneChangeController,
  SessionProofController,
} from './account.controller.ts';
import { AccountEndings } from './account-endings.ts';
import { AccountEraser } from './account-eraser.ts';
import { AccountViews } from './account-view.service.ts';
import { AppLinksController, IdentityClaimsController } from './app-links.controller.ts';
import { AppLinksService } from './app-links.service.ts';
import { CheckIns } from './check-ins.service.ts';
import { Consents } from './consents.service.ts';
import { PatientDayController } from './day.controller.ts';
import { AccountDeletionController, WebDeletionController } from './deletion.controller.ts';
import { DeletionProofs } from './deletion-proofs.ts';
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
import { NewsSender, SEND_APP_NEWS } from './news-sender.ts';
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
    sendNews = false,
  }: {
    identity: Import;
    patientAccount: Import;
    onlineBooking: Import;
    publicPage: Import;
    /** Sends the app's news by itself (production); without it only `NewsSender.run()` does. */
    sendNews?: boolean | undefined;
  }): DynamicModule {
    return {
      module: PatientAppModule,
      imports: [identity, patientAccount, onlineBooking, publicPage],
      controllers: [
        PatientAccountController,
        PhoneChangeController,
        SessionProofController,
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
        { provide: SEND_APP_NEWS, useValue: sendNews },
        NewsSender,
        AccountEndings,
        AccountEraser,
        DeletionProofs,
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
