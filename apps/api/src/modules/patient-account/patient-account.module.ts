// The patient-account bounded context (spec A-11a, A-11b; ADR-0063; slices A-11a-04, A-11b-04): a person's
// one account outside every clinic. It owns `patient_account`, `patient_sign_in`, `patient_session`,
// `patient_person` and `patient_consent`, opens an account with A-09's proof of a phone on the auth
// path, moves it to another number, and answers the guard which patient is calling (PATIENT_PORT).
// The account's routes are the patient-app module's, which knows the clinics too.
import {
  type DynamicModule,
  Inject,
  Module,
  type ModuleMetadata,
  type OnApplicationShutdown,
} from '@nestjs/common';
import type { PatientDb } from '@shifa/db';
import { PATIENT_PORT } from '../../access/index.ts';
import { AccountPushes } from './account-pushes.ts';
import { PATIENT_DB, PatientAccounts } from './patient-accounts.ts';
import { PATIENT_APP_OPTIONS, type PatientAppConfig } from './patient-app-options.ts';
import { PatientSessions } from './patient-sessions.ts';
import { PhoneChanges } from './phone-changes.service.ts';
import { Recoveries } from './recoveries.service.ts';
import { SessionProofs } from './session-proofs.service.ts';
import { PatientSignIns } from './sign-in.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class PatientAccountModule implements OnApplicationShutdown {
  constructor(@Inject(PATIENT_DB) private readonly db: PatientDb) {}

  /** `patientDb`: created once in main.ts (or by a test); closed here at shutdown. */
  static register({
    patientDb,
    identity,
    app,
  }: {
    patientDb: PatientDb;
    identity: Import;
    app: PatientAppConfig;
  }): DynamicModule {
    const services = [
      PatientSessions,
      PatientSignIns,
      PatientAccounts,
      AccountPushes,
      PhoneChanges,
      Recoveries,
      SessionProofs,
    ];
    return {
      module: PatientAccountModule,
      imports: [identity],
      providers: [
        { provide: PATIENT_DB, useValue: patientDb },
        { provide: PATIENT_APP_OPTIONS, useValue: app },
        ...services,
        { provide: PATIENT_PORT, useExisting: PatientSessions },
      ],
      exports: [PATIENT_DB, PATIENT_APP_OPTIONS, ...services],
    };
  }

  async onApplicationShutdown(): Promise<void> {
    await this.db.close();
  }
}
