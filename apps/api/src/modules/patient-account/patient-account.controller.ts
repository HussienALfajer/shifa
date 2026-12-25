// The signed-in patient's own account (spec A-11a criteria 19, 27, 52; slice A-11a-04). The sign-in's
// routes are online booking's, which knows the time that waits.
import { Body, Controller, Delete, Get, HttpCode, Inject, Put } from '@nestjs/common';
import {
  type PatientSession,
  type PersonList,
  patientConsentSave,
  patientPersons,
  patientSessionEnd,
  patientSessionRead,
  type RequestBody,
} from '@shifa/contracts';
import { CurrentPatient, PatientOnly, type PatientPrincipal } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { CLEAR_PROOF_COOKIE } from '../identity/index.ts';
import { PatientAccounts } from './patient-accounts.ts';
import { PatientSessions } from './patient-sessions.ts';
import { CLEAR_PATIENT_COOKIE } from './session-cookie.ts';

@Controller('patient')
export class PatientAccountController {
  constructor(
    @Inject(PatientAccounts) private readonly accounts: PatientAccounts,
    @Inject(PatientSessions) private readonly sessions: PatientSessions,
  ) {}

  @PatientOnly()
  @Contract(patientSessionRead)
  @Get('session')
  session(@CurrentPatient() patient: PatientPrincipal): Promise<PatientSession> {
    return this.accounts.session(patient);
  }

  @PatientOnly()
  @Contract(patientSessionEnd)
  @HttpCode(204)
  @Delete('session')
  async end(
    @CurrentPatient() patient: PatientPrincipal,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    await this.sessions.end(patient, request.requestId);
    request.setCookie(CLEAR_PATIENT_COOKIE);
    request.setCookie(CLEAR_PROOF_COOKIE);
  }

  @PatientOnly()
  @Contract(patientConsentSave)
  @Put('consent')
  async consent(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() body: RequestBody<typeof patientConsentSave>,
  ): Promise<PatientSession> {
    await this.accounts.consent(patient.accountId, body.privacyVersion);
    return this.accounts.session(patient);
  }

  @PatientOnly()
  @Contract(patientPersons)
  @Get('persons')
  async persons(@CurrentPatient() patient: PatientPrincipal): Promise<PersonList> {
    return { items: await this.accounts.persons(patient) };
  }
}
