import { type DynamicModule, Module } from '@nestjs/common';
import type { AuthDb, PatientDb, PlatformDb, ShifaDb } from '@shifa/db';
import type { PdfServiceConfig } from '@shifa/print-templates/node';
import type { StorageConfig } from '@shifa/storage';
import { AccessModule, type PermissionDefinition } from './access/index.ts';
import { loadPatientAppConfig } from './config/patient-app.ts';
import { AnnouncementsModule } from './modules/announcements/index.ts';
import { AppointmentsModule } from './modules/appointments/index.ts';
import { BillingModule } from './modules/billing/index.ts';
import { BranchesModule } from './modules/branches/index.ts';
import { CapabilitiesModule } from './modules/capabilities/index.ts';
import { ClinicalModule } from './modules/clinical/index.ts';
import { type ClinicalContent, ClinicalListsModule } from './modules/clinical-lists/index.ts';
import { DentalPlansModule } from './modules/dental-plans/index.ts';
import { type EntitlementDefinition, EntitlementsModule } from './modules/entitlements/index.ts';
import { ExportsModule } from './modules/exports/index.ts';
import { FilesModule } from './modules/files/index.ts';
import { type FlagDefinition, FlagsModule } from './modules/flags/index.ts';
import { HealthModule } from './modules/health/index.ts';
import { HomeModule } from './modules/home/index.ts';
import {
  BetterAuthAdapter,
  DEFAULT_CLINIC_WEB_URL,
  IdentityModule,
  type IdentitySecrets,
} from './modules/identity/index.ts';
import { MessagingModule, type WhatsAppOptions } from './modules/messaging/index.ts';
import { OnlineBookingModule } from './modules/online-booking/index.ts';
import { PatientAccountModule, type PatientAppConfig } from './modules/patient-account/index.ts';
import { ClinicMessages, PatientAppModule } from './modules/patient-app/index.ts';
import { PatientsModule } from './modules/patients/index.ts';
import { PlacesModule } from './modules/places/index.ts';
import { PlatformModule } from './modules/platform/index.ts';
import { PrintModule } from './modules/print/index.ts';
import { PublicPageModule } from './modules/public-page/index.ts';
import { QueueModule } from './modules/queue/index.ts';
import { RealtimeModule, type RealtimeOptions } from './modules/realtime/index.ts';
import { ReportsModule } from './modules/reports/index.ts';
import { SchedulingModule } from './modules/scheduling/index.ts';
import { type SettingDefinition, SettingsModule } from './modules/settings/index.ts';
import { SupportModule } from './modules/support/index.ts';
import { TeamModule } from './modules/team/index.ts';
import { UsageModule } from './modules/usage/index.ts';
import { VerificationModule } from './modules/verification/index.ts';
import { VoiceModule } from './modules/voice/index.ts';
import type { Clock } from './platform/clock.ts';
import { ContractModule } from './platform/contract/index.ts';
import { DatabaseModule } from './platform/database.module.ts';
import { TestSupportModule } from './platform/test-support.ts';

/** Root module. Product modules live in src/modules/<context>/ behind an index.ts. */
@Module({})
export class AppModule {
  /** `testRoutes` (NODE_ENV=test only) adds the test-only routes; never in production. */
  static register({
    db,
    authDb,
    platformDb,
    patientDb,
    secrets,
    clock,
    clinicWebUrl,
    permissions,
    entitlements: entitlementKeys,
    flags: flagKeys,
    settings: settingKeys,
    clinicalContent,
    realtime,
    storage,
    pdf,
    mapTilesPath,
    bookingWebUrl,
    whatsapp,
    patientApp,
    testRoutes = false,
  }: {
    db: ShifaDb;
    /** shifa_auth (ADR-0043): identity tables, for the identity module. */
    authDb: AuthDb;
    /** shifa_platform (ADR-0043): the super-admin API, audited per call. */
    platformDb: PlatformDb;
    /** shifa_patient (ADR-0063): a signed-in patient's own reads. Closed at shutdown. */
    patientDb: PatientDb;
    secrets: IdentitySecrets;
    /** Defaults to the system clock; tests pass one they move. */
    clock?: Clock;
    /** Origin of the clinic web app, for setup links. */
    clinicWebUrl?: string | undefined;
    /** The permission catalogue; production's by default (tests add their own keys). */
    permissions?: readonly PermissionDefinition[] | undefined;
    /** The entitlement catalogue; production's by default (tests add their own keys). */
    entitlements?: readonly EntitlementDefinition[] | undefined;
    /** The flag catalogue; production's by default (tests add their own flags). */
    flags?: readonly FlagDefinition[] | undefined;
    /** The setting catalogue; production's by default (tests add their own keys). */
    settings?: readonly SettingDefinition[] | undefined;
    /** The versions of the platform's clinical lists (A-07-04); production's by default. */
    clinicalContent?: ClinicalContent | undefined;
    /** Centrifugo and the relay (A-05-05); unset: no Centrifugo and no relay (tests). */
    realtime?: RealtimeOptions | undefined;
    /** Garage and the root keys of files (A-07-08); unset: the file routes answer 503. */
    storage?: StorageConfig | undefined;
    /** Gotenberg (A-08-04); unset: issued documents wait for their stored PDF. */
    pdf?: PdfServiceConfig | undefined;
    /** The map's PMTiles file (A-11a-02); unset: its tiles answer 503. */
    mapTilesPath?: string | undefined;
    /** Origin of the clinics' public pages (A-11a-03); unset: local development's. */
    bookingWebUrl?: string | undefined;
    /** WAHA (A-09-02); unset: no number is linked or verified, and no health check runs. */
    whatsapp?: WhatsAppOptions | undefined;
    /** The patient app (A-11b-04); unset: every version is answered and no paper appears by itself. */
    patientApp?: PatientAppConfig | undefined;
    testRoutes?: boolean;
  }): DynamicModule {
    const identity = IdentityModule.register({
      authDb,
      secrets,
      ...(clock ? { clock } : {}),
      ...(clinicWebUrl ? { clinicWebUrl } : {}),
    });
    const entitlements = EntitlementsModule.register({
      platformDb,
      identity,
      ...(entitlementKeys ? { entitlements: entitlementKeys } : {}),
    });
    const flags = FlagsModule.register({
      platformDb,
      identity,
      ...(flagKeys ? { flags: flagKeys } : {}),
    });
    const reports = ReportsModule.register({ identity });
    const patientAccount = PatientAccountModule.register({
      patientDb,
      identity,
      app: patientApp ?? loadPatientAppConfig({}),
    });
    const publicPage = PublicPageModule.register({
      platformDb,
      identity,
      entitlements,
      mapTilesPath,
      bookingWebUrl,
      keepIndex: whatsapp?.engine,
    });
    const onlineBooking = OnlineBookingModule.register({ identity, patientAccount, publicPage });
    return {
      module: AppModule,
      imports: [
        DatabaseModule.register(db),
        identity,
        entitlements,
        PlatformModule.register({ platformDb, identity, entitlements }),
        AccessModule.register({
          imports: [identity],
          authPort: BetterAuthAdapter,
          ...(permissions ? { permissions } : {}),
        }),
        flags,
        CapabilitiesModule.register({ entitlements, flags }),
        TeamModule.register({ identity, entitlements }),
        SettingsModule.register({
          platformDb,
          ...(settingKeys ? { settings: settingKeys } : {}),
        }),
        BranchesModule.register({ identity, entitlements }),
        PlacesModule.register({ platformDb, identity }),
        PatientsModule.register({ identity, entitlements }),
        SchedulingModule.register({ identity }),
        AppointmentsModule.register({ identity }),
        RealtimeModule.register({ flags }, realtime),
        MessagingModule.register(
          { platformDb, identity, entitlements },
          { patientApp: new ClinicMessages(patientDb, authDb), ...whatsapp },
        ),
        QueueModule.register({ identity, flags }),
        BillingModule.register({ identity }),
        VoiceModule.register({ platformDb, identity }),
        ClinicalListsModule.register({ platformDb, identity, content: clinicalContent }),
        FilesModule.register({ identity, storage }),
        ClinicalModule.register({
          identity,
          content: clinicalContent,
          patientAppSince: patientApp?.since,
        }),
        DentalPlansModule.register({ identity, consentTexts: clinicalContent?.consentTexts }),
        PrintModule.register({ identity, pdf }),
        VerificationModule.register({ platformDb, identity, storage }),
        publicPage,
        patientAccount,
        onlineBooking,
        PatientAppModule.register({
          identity,
          patientAccount,
          onlineBooking,
          publicPage,
          sendNews: whatsapp?.engine,
        }),
        reports,
        HomeModule.register({ identity }),
        ExportsModule.register({ identity, reports }),
        AnnouncementsModule.register({ platformDb, identity }),
        UsageModule.register({ platformDb, identity }),
        SupportModule.register({
          platformDb,
          identity,
          clinicWebUrl: clinicWebUrl ?? DEFAULT_CLINIC_WEB_URL,
        }),
        ContractModule,
        HealthModule,
        ...(testRoutes ? [TestSupportModule] : []),
      ],
    };
  }
}
