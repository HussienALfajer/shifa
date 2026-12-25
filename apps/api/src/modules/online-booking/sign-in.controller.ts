// A patient's sign-in (spec A-11a criteria 18, 32, 65; slice A-11a-04): the account is patient-account's;
// here it carries the time that waits, so that a page closed and opened again goes on from there.
// Public, since nobody is signed in yet: the proof is its device's, by an HttpOnly cookie.
import { Body, Controller, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import {
  type PatientSignIn,
  type PhoneProof,
  patientSignInBirthYear,
  patientSignInRead,
  patientSignInStart,
  type RequestBody,
  type RequestParams,
} from '@shifa/contracts';
import { Public } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { PROOF_COOKIE, proofRequest } from '../identity/index.ts';
import { PATIENT_COOKIE, PatientSignIns, type SignInStep } from '../patient-account/index.ts';
import { Holds } from './holds.service.ts';

const deviceOf = (request: RequestMeta) => ({
  requestId: request.requestId,
  proofCookie: request.cookie(PROOF_COOKIE),
  sessionCookie: request.cookie(PATIENT_COOKIE),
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
    request.setCookie(cookie);
    if (body.holdId !== undefined) {
      const until = new Date(proof.expiresAt);
      await this.holds.lastWith(body.holdId, request.cookie(PROOF_COOKIE), until);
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

  async #answer(step: SignInStep, request: RequestMeta): Promise<PatientSignIn> {
    const { holdId, cookie, accountId, ...answer } = step;
    const device = request.cookie(PROOF_COOKIE);
    if (cookie !== null) request.setCookie(cookie);
    if (accountId !== null) await this.holds.proven(device, accountId);
    return { ...answer, hold: await this.holds.ofSignIn(holdId, device) };
  }
}
