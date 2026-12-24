// Verifying a patient's phone at reception (slice A-09-02): the code travels in the body, never in
// a path, and support sessions reach neither route (both are writes: an audited read of a number).
import { Body, Controller, HttpCode, Inject, Param, Post } from '@nestjs/common';
import {
  type PhoneClaim,
  type PhoneClaimVerified,
  phoneClaimConfirm,
  phoneClaimFind,
  type RequestBody,
  type RequestParams,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { rolesInScope } from './fields/fields.controller.ts';
import { PatientPhoneClaimsService } from './phone-claims.service.ts';

@Controller('patients/phone-claims')
export class PatientPhoneClaimsController {
  constructor(
    @Inject(PatientPhoneClaimsService) private readonly claims: PatientPhoneClaimsService,
  ) {}

  @RequirePermission('patients.phone.verify')
  @Contract(phoneClaimFind)
  @HttpCode(200)
  @Post('find')
  find(
    @Body() body: RequestBody<typeof phoneClaimFind>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PhoneClaim> {
    return this.claims.find(scope, rolesInScope(principal, scope), body.code, request.requestId);
  }

  @RequirePermission('patients.phone.verify')
  @Contract(phoneClaimConfirm)
  @HttpCode(200)
  @Post(':id/confirm')
  confirm(
    @Param() params: RequestParams<typeof phoneClaimConfirm>,
    @Body() body: RequestBody<typeof phoneClaimConfirm>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PhoneClaimVerified> {
    return this.claims.confirm(
      scope,
      rolesInScope(principal, scope),
      params.id,
      body.commandId,
      request.requestId,
    );
  }
}
