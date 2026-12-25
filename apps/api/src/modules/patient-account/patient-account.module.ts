// The patient-account bounded context (spec A-11a; ADR-0063; slice A-11a-04): a person's one account
// outside every clinic. It owns `patient_account`, `patient_sign_in`, `patient_session`,
// `patient_person` and `patient_consent`, opens an account with A-09's proof of a phone on the auth
// path, and answers the guard which patient is calling (PATIENT_PORT).
import {
  type DynamicModule,
  Inject,
  Module,
  type ModuleMetadata,
  type OnApplicationShutdown,
} from '@nestjs/common';
import type { PatientDb } from '@shifa/db';
import { PATIENT_PORT } from '../../access/index.ts';
import { PatientAccountController } from './patient-account.controller.ts';
import { PATIENT_DB, PatientAccounts } from './patient-accounts.ts';
import { PatientSessions } from './patient-sessions.ts';
import { PatientSignIns } from './sign-in.service.ts';

type Import = NonNullable<ModuleMetadata['imports']>[number];

@Module({})
export class PatientAccountModule implements OnApplicationShutdown {
  constructor(@Inject(PATIENT_DB) private readonly db: PatientDb) {}

  /** `patientDb`: created once in main.ts (or by a test); closed here at shutdown. */
  static register({
    patientDb,
    identity,
  }: {
    patientDb: PatientDb;
    identity: Import;
  }): DynamicModule {
    return {
      module: PatientAccountModule,
      imports: [identity],
      controllers: [PatientAccountController],
      providers: [
        { provide: PATIENT_DB, useValue: patientDb },
        PatientSessions,
        PatientSignIns,
        PatientAccounts,
        { provide: PATIENT_PORT, useExisting: PatientSessions },
      ],
      exports: [PATIENT_DB, PatientSessions, PatientSignIns, PatientAccounts],
    };
  }

  async onApplicationShutdown(): Promise<void> {
    await this.db.close();
  }
}
