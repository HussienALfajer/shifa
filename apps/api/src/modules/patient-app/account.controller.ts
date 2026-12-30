// The account itself (spec A-11a criteria 18, 19, 27; A-11b criteria 3, 4, 6, 52, 74; slices A-11a-04,
// A-11b-04): the session, the privacy text agreed to, a new number, and an older account that comes back
// by identity. The app holds its session as a token and its device's secret itself; a browser holds
// both as cookies.
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import {
  type AccountRecovery,
  type AccountRecoveryRead,
  type PatientSession,
  type PhoneChange,
  type PhoneProof,
  patientAccountRestore,
  patientConsentSave,
  patientPhoneChange,
  patientPhoneChangeRead,
  patientPhoneChangeTake,
  patientRecoveryRead,
  patientRecoveryStart,
  patientSessionEnd,
  patientSessionProof,
  patientSessionProofRead,
  patientSessionRead,
  type RequestBody,
  type RequestParams,
  type SessionProof,
} from '@shifa/contracts';
import {
  CurrentPatient,
  OpenWhileDeleting,
  PatientOnly,
  type PatientPrincipal,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import {
  CLEAR_PROOF_COOKIE,
  proofRequest,
  proofSecretOf,
  setProofCookie,
} from '../identity/index.ts';
import {
  CLEAR_PATIENT_COOKIE,
  PatientAccounts,
  PatientSessions,
  PhoneChanges,
  Recoveries,
  SessionProofs,
} from '../patient-account/index.ts';
import { AccountViews } from './account-view.service.ts';
import { Families } from './families.service.ts';

@Controller('patient')
export class PatientAccountController {
  constructor(
    @Inject(PatientSessions) private readonly sessions: PatientSessions,
    @Inject(PatientAccounts) private readonly accounts: PatientAccounts,
    @Inject(AccountViews) private readonly views: AccountViews,
    @Inject(Recoveries) private readonly recoveries: Recoveries,
    @Inject(Families) private readonly families: Families,
  ) {}

  @PatientOnly()
  @OpenWhileDeleting()
  @Contract(patientSessionRead)
  @Get('session')
  session(@CurrentPatient() patient: PatientPrincipal): Promise<PatientSession> {
    return this.views.session(patient);
  }

  @PatientOnly()
  @OpenWhileDeleting()
  @Contract(patientSessionEnd)
  @HttpCode(204)
  @Delete('session')
  async end(
    @CurrentPatient() patient: PatientPrincipal,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    await this.sessions.end(patient, request.requestId);
    if (patient.client === 'app') return;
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
    return this.views.session(patient);
  }

  @PatientOnly()
  @OpenWhileDeleting()
  @Contract(patientAccountRestore)
  @HttpCode(200)
  @Post('account/restore')
  async restore(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() _body: RequestBody<typeof patientAccountRestore>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientSession> {
    await this.recoveries.restore(patient, request.requestId);
    return this.views.session({ ...patient, deletesOn: null });
  }

  @PatientOnly()
  @Contract(patientRecoveryStart)
  @Post('account/recovery')
  recover(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() body: RequestBody<typeof patientRecoveryStart>,
  ): Promise<AccountRecovery> {
    return this.recoveries.start(patient, body.oldPhone);
  }

  @PatientOnly()
  @Contract(patientRecoveryRead)
  @Get('account/recovery/:id')
  async recovered(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientRecoveryRead>,
    @ClientRequest() request: RequestMeta,
  ): Promise<AccountRecoveryRead> {
    const { requestId } = request;
    const { read, cookie } = await this.recoveries.read(
      patient,
      params.id,
      requestId,
      (accountId, clinicId) => this.families.closeElsewhere(accountId, clinicId, requestId),
    );
    if (cookie !== null) request.setCookie(cookie);
    return read;
  }
}

@Controller('patient/phone-change')
export class PhoneChangeController {
  constructor(@Inject(PhoneChanges) private readonly changes: PhoneChanges) {}

  @PatientOnly()
  @Contract(patientPhoneChange)
  @Post()
  async start(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() body: RequestBody<typeof patientPhoneChange>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PhoneProof> {
    const { proof, cookie } = await this.changes.start(patient, body.phone, proofRequest(request));
    setProofCookie(request, cookie);
    return proof;
  }

  @PatientOnly()
  @Contract(patientPhoneChangeRead)
  @Get(':id')
  read(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientPhoneChangeRead>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PhoneChange> {
    return this.changes.read(patient, params.id, proofSecretOf(request), request.requestId);
  }

  @PatientOnly()
  @Contract(patientPhoneChangeTake)
  @HttpCode(200)
  @Post(':id/take')
  take(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientPhoneChangeTake>,
    @Body() body: RequestBody<typeof patientPhoneChangeTake>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PhoneChange> {
    const { requestId } = request;
    return this.changes.take(patient, params.id, body.commandId, proofSecretOf(request), requestId);
  }
}

/** The account's own number, by the phone itself after a clinic's word (ADR-0069). */
@Controller('patient/session/proof')
export class SessionProofController {
  constructor(@Inject(SessionProofs) private readonly proofs: SessionProofs) {}

  @PatientOnly()
  @Contract(patientSessionProof)
  @Post()
  async start(
    @CurrentPatient() patient: PatientPrincipal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PhoneProof> {
    const { proof, cookie } = await this.proofs.start(patient, proofRequest(request));
    setProofCookie(request, cookie);
    return proof;
  }

  @PatientOnly()
  @Contract(patientSessionProofRead)
  @Get(':id')
  read(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientSessionProofRead>,
    @ClientRequest() request: RequestMeta,
  ): Promise<SessionProof> {
    return this.proofs.read(patient, params.id, proofSecretOf(request), request.requestId);
  }
}
