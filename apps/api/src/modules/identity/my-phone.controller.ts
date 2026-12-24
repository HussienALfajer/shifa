// The signed-in person proves their own phone and, once it is verified, answers the invitations sent
// to it (spec A-09 criterion 30; closes OD-91's wait; slice A-09-02). @SignedIn: a person's own
// account, never a clinic's data.
import { Controller, Get, HttpCode, Inject, NotFoundException, Param, Post } from '@nestjs/common';
import {
  type MyClinics,
  myInvitationAccept,
  myInvitationDecline,
  myPhoneVerification,
  myPhoneVerify,
  type PhoneProof,
  type RequestParams,
} from '@shifa/contracts';
import { CurrentPrincipal, type Principal, SignedIn } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { AccountService } from './account.service.ts';
import { proofRequest } from './password-reset.controller.ts';
import { PhoneProofs } from './phone-proofs.ts';
import { PROOF_COOKIE } from './proof-keys.ts';
import { SwitcherService } from './switcher.service.ts';

@Controller('me')
export class MyPhoneController {
  constructor(
    @Inject(PhoneProofs) private readonly proofs: PhoneProofs,
    @Inject(AccountService) private readonly account: AccountService,
    @Inject(SwitcherService) private readonly switcher: SwitcherService,
  ) {}

  @SignedIn()
  @Contract(myPhoneVerify)
  @Post('phone/verification')
  async verify(
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PhoneProof> {
    const { phoneE164 } = await this.account.profile(principal);
    const { proof, cookie } = await this.proofs.start(
      { purpose: 'staff_phone', phoneE164, userId: principal.userId },
      proofRequest(request),
    );
    request.setCookie(cookie);
    return proof;
  }

  @SignedIn()
  @Contract(myPhoneVerification)
  @Get('phone/verification/:id')
  async verification(
    @Param() params: RequestParams<typeof myPhoneVerification>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PhoneProof> {
    const proof = await this.proofs.find(params.id, 'staff_phone', request.cookie(PROOF_COOKIE));
    if (proof?.userId !== principal.userId) throw new NotFoundException();
    return this.proofs.view(proof);
  }

  @SignedIn()
  @Contract(myInvitationAccept)
  @HttpCode(200)
  @Post('invitations/:id/accept')
  accept(
    @Param() params: RequestParams<typeof myInvitationAccept>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<MyClinics> {
    return this.switcher.answerInvitation(principal, params.id, 'accepted', request.requestId);
  }

  @SignedIn()
  @Contract(myInvitationDecline)
  @HttpCode(200)
  @Post('invitations/:id/decline')
  decline(
    @Param() params: RequestParams<typeof myInvitationDecline>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<MyClinics> {
    return this.switcher.answerInvitation(principal, params.id, 'declined', request.requestId);
  }
}
