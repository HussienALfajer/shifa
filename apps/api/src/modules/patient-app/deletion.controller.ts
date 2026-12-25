// Deleting the account (spec A-11b criteria 6, 51, 52, 69; slice A-11b-04): in the app after its number
// was proven again, and on a public page by the number alone, which opens no session.
import { Body, Controller, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import {
  type AccountDeletion,
  type DeletionPlan,
  type DeletionProof,
  type PhoneProof,
  patientAccountDelete,
  patientDeletionPlan,
  patientDeletionProof,
  patientDeletionProofClaim,
  patientDeletionProofRead,
  type ReceptionCode,
  type RequestBody,
  type RequestParams,
  type WebDeletion,
  webDeletionBirthYear,
  webDeletionClaim,
  webDeletionConfirm,
  webDeletionIdentityClaim,
  webDeletionRead,
  webDeletionStart,
} from '@shifa/contracts';
import { CurrentPatient, PatientOnly, type PatientPrincipal, Public } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { proofRequest, proofSecretOf, setProofCookie } from '../identity/index.ts';
import type { ProofDevice } from './deletion-proofs.ts';
import { Deletions } from './deletions.service.ts';
import { WebDeletions } from './web-deletions.service.ts';

const deviceOf = (request: RequestMeta): ProofDevice => ({
  secret: proofSecretOf(request),
  requestId: request.requestId,
});

@Controller('patient/account/deletion')
export class AccountDeletionController {
  constructor(@Inject(Deletions) private readonly deletions: Deletions) {}

  @PatientOnly()
  @Contract(patientDeletionPlan)
  @Get()
  plan(@CurrentPatient() patient: PatientPrincipal): Promise<DeletionPlan> {
    return this.deletions.plan(patient.accountId);
  }

  @PatientOnly()
  @Contract(patientDeletionProof)
  @Post('proof')
  async prove(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() body: RequestBody<typeof patientDeletionProof>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PhoneProof> {
    const asked = proofRequest(request);
    const { proof, cookie } = await this.deletions.prove(patient, body.way, asked);
    setProofCookie(request, cookie);
    return proof;
  }

  @PatientOnly()
  @Contract(patientDeletionProofRead)
  @Get('proof/:id')
  proof(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientDeletionProofRead>,
    @ClientRequest() request: RequestMeta,
  ): Promise<DeletionProof> {
    return this.deletions.proof(patient, params.id, deviceOf(request));
  }

  @PatientOnly()
  @Contract(patientDeletionProofClaim)
  @Post('proof/:id/claim')
  claim(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientDeletionProofClaim>,
    @ClientRequest() request: RequestMeta,
  ): Promise<ReceptionCode> {
    return this.deletions.claim(patient, params.id, deviceOf(request));
  }

  @PatientOnly()
  @Contract(patientAccountDelete)
  @HttpCode(200)
  @Post()
  ask(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() body: RequestBody<typeof patientAccountDelete>,
    @ClientRequest() request: RequestMeta,
  ): Promise<AccountDeletion> {
    return this.deletions.ask(patient, body, deviceOf(request));
  }
}

@Controller('public/account-deletion')
export class WebDeletionController {
  constructor(@Inject(WebDeletions) private readonly deletions: WebDeletions) {}

  @Public()
  @Contract(webDeletionStart)
  @Post()
  async start(
    @Body() body: RequestBody<typeof webDeletionStart>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PhoneProof> {
    const { proof, cookie } = await this.deletions.start(body, proofRequest(request));
    setProofCookie(request, cookie);
    return proof;
  }

  @Public()
  @Contract(webDeletionRead)
  @Get(':id')
  read(
    @Param() params: RequestParams<typeof webDeletionRead>,
    @ClientRequest() request: RequestMeta,
  ): Promise<WebDeletion> {
    return this.deletions.read(params.id, deviceOf(request));
  }

  @Public()
  @Contract(webDeletionClaim)
  @Post(':id/claim')
  claim(
    @Param() params: RequestParams<typeof webDeletionClaim>,
    @ClientRequest() request: RequestMeta,
  ): Promise<ReceptionCode> {
    return this.deletions.claim(params.id, deviceOf(request));
  }

  @Public()
  @Contract(webDeletionBirthYear)
  @HttpCode(200)
  @Post(':id/birth-year')
  birthYear(
    @Param() params: RequestParams<typeof webDeletionBirthYear>,
    @Body() body: RequestBody<typeof webDeletionBirthYear>,
    @ClientRequest() request: RequestMeta,
  ): Promise<WebDeletion> {
    return this.deletions.birthYear(params.id, body.year, deviceOf(request));
  }

  @Public()
  @Contract(webDeletionIdentityClaim)
  @Post(':id/identity-claim')
  identityClaim(
    @Param() params: RequestParams<typeof webDeletionIdentityClaim>,
    @ClientRequest() request: RequestMeta,
  ): Promise<ReceptionCode> {
    return this.deletions.identityClaim(params.id, deviceOf(request));
  }

  @Public()
  @Contract(webDeletionConfirm)
  @HttpCode(200)
  @Post(':id/confirm')
  confirm(
    @Param() params: RequestParams<typeof webDeletionConfirm>,
    @Body() body: RequestBody<typeof webDeletionConfirm>,
    @ClientRequest() request: RequestMeta,
  ): Promise<WebDeletion> {
    return this.deletions.confirm(params.id, body, deviceOf(request));
  }
}
