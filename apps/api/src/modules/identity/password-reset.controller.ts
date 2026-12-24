// «نسيت كلمة المرور» (spec A-09 criteria 29, 45; slice A-09-02): public, because the person cannot
// sign in. A proof is read and used only by the browser that started it (its HttpOnly cookie).
import { Body, Controller, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import {
  type PasswordResetStatus,
  type PhoneProof,
  passwordResetComplete,
  passwordResetRead,
  passwordResetStart,
  type RequestBody,
  type RequestParams,
} from '@shifa/contracts';
import { Public } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { PasswordResets } from './password-reset.service.ts';
import type { ProofRequest } from './phone-proofs.ts';
import { PROOF_COOKIE } from './proof-keys.ts';

/** What a proof reads of the request: its device's cookie and the address its limits count. */
export const proofRequest = (request: RequestMeta): ProofRequest => ({
  requestId: request.requestId,
  ip: request.ip,
  cookie: request.cookie(PROOF_COOKIE),
});

@Controller('auth/password-reset')
export class PasswordResetController {
  constructor(@Inject(PasswordResets) private readonly resets: PasswordResets) {}

  /** Public: one answer for every number; limits by device and address in PhoneProofs. */
  @Public()
  @Contract(passwordResetStart)
  @Post()
  async start(
    @Body() body: RequestBody<typeof passwordResetStart>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PhoneProof> {
    const { proof, cookie } = await this.resets.start(body.phone, proofRequest(request));
    request.setCookie(cookie);
    return proof;
  }

  @Public()
  @Contract(passwordResetRead)
  @Get(':id')
  read(
    @Param() params: RequestParams<typeof passwordResetRead>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PasswordResetStatus> {
    return this.resets.read(params.id, request.cookie(PROOF_COOKIE));
  }

  @Public()
  @Contract(passwordResetComplete)
  @HttpCode(204)
  @Post(':id/complete')
  async complete(
    @Param() params: RequestParams<typeof passwordResetComplete>,
    @Body() body: RequestBody<typeof passwordResetComplete>,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    await this.resets.complete(params.id, body.password, proofRequest(request));
  }
}
