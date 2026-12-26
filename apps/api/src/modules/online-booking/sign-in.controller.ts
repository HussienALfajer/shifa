// A patient's sign-in (spec A-11a criteria 18, 32, 65; A-11b criteria 2, 3, 51; slices A-11a-04,
// A-11b-04): the account is patient-account's; here it carries the time that waits, so that a page closed
// and opened again goes on from there. Public, since nobody is signed in yet: the proof is its
// device's, by an HttpOnly cookie or by the app's own secret.
import { Body, Controller, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import {
  type PatientSignIn,
  type PhoneProof,
  patientSignInBirthYear,
  patientSignInClaim,
  patientSignInIdentityClaim,
  patientSignInRead,
  patientSignInStart,
  type ReceptionCode,
  type RequestBody,
  type RequestParams,
} from '@shifa/contracts';
import { Public } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { proofRequest, proofSecretOf, setProofCookie } from '../identity/index.ts';
import {
  credentialOf,
  PatientSignIns,
  type SignInDevice,
  type SignInStep,
} from '../patient-account/index.ts';
import { Holds } from './holds.service.ts';

const deviceOf = (request: RequestMeta): SignInDevice => ({
  requestId: request.requestId,
  proofCookie: proofSecretOf(request),
  session: credentialOf(request),
});

@Controller('patient/sign-in')
export class SignInController {
  constructor(
    @Inject(PatientSignIns) private readonly signIns: PatientSignIns,
    @Inject(Holds) private readonly holds: Holds,
  ) {}

  @Public()
  @Contract(patientSignInStart)
  @Post()
  async start(
    @Body() body: RequestBody<typeof patientSignInStart>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PhoneProof> {
    const { proof, cookie } = await this.signIns.start(body, proofRequest(request));
    setProofCookie(request, cookie);
    if (body.holdId !== undefined) {
      const until = new Date(proof.expiresAt);
      await this.holds.lastWith(body.holdId, proofSecretOf(request), until);
    }
    return proof;
  }

  @Public()
  @Contract(patientSignInRead)
  @Get(':id')
  async read(
    @Param() params: RequestParams<typeof patientSignInRead>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientSignIn> {
    return this.#answer(await this.signIns.read(params.id, deviceOf(request)), request);
  }

  @Public()
  @Contract(patientSignInBirthYear)
  @HttpCode(200)
  @Post(':id/birth-year')
  async birthYear(
    @Param() params: RequestParams<typeof patientSignInBirthYear>,
    @Body() body: RequestBody<typeof patientSignInBirthYear>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientSignIn> {
    return this.#answer(await this.signIns.birthYear(params.id, body, deviceOf(request)), request);
  }

  @Public()
  @Contract(patientSignInClaim)
  @Post(':id/claim')
  claim(
    @Param() params: RequestParams<typeof patientSignInClaim>,
    @ClientRequest() request: RequestMeta,
  ): Promise<ReceptionCode> {
    return this.signIns.claim(params.id, deviceOf(request));
  }

  @Public()
  @Contract(patientSignInIdentityClaim)
  @Post(':id/identity-claim')
  identityClaim(
    @Param() params: RequestParams<typeof patientSignInIdentityClaim>,
    @ClientRequest() request: RequestMeta,
  ): Promise<ReceptionCode> {
    return this.signIns.identityClaim(params.id, deviceOf(request));
  }

  async #answer(step: SignInStep, request: RequestMeta): Promise<PatientSignIn> {
    const { holdId, cookie, accountId } = step;
    const device = proofSecretOf(request);
    if (cookie !== null) request.setCookie(cookie);
    // Opened by this very call: the times this device holds are the account's now.
    if (accountId !== null) await this.holds.proven(device, accountId);
    return {
      state: step.state,
      expiresAt: step.expiresAt,
      next: step.next,
      birthYearOf: step.birthYearOf,
      attemptsLeft: step.attemptsLeft,
      identity: step.identity,
      deletesOn: step.deletesOn,
      opensAt: step.opensAt,
      token: step.token,
      hold: await this.holds.ofSignIn(holdId, device),
    };
  }
}
