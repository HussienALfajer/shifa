// The routes of slice A-07-07 (spec A-07 criteria 19–21, 38, 42; the screen contract's «الزيارة»,
// «الملحق» and «بانتظار التوقيع» rows), for `clinical.notes.write` (the doctor) but the counts by
// doctor (`clinical.setup.manage`, the owner). The services decide whose visit it is and its state.
// Registered before VisitsController, whose `:id` would take `unsigned`.
import { Body, Controller, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import {
  type Addendum,
  clinicalAddendumAdd,
  clinicalDeleteEmpty,
  clinicalUnsigned,
  clinicalUnsignedByDoctor,
  clinicalVisitSign,
  type DeletedVisits,
  type RequestBody,
  type RequestParams,
  type UnsignedByDoctor,
  type UnsignedVisits,
  type Visit,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { SigningService } from './signing.service.ts';
import { UnsignedService } from './unsigned.service.ts';

@Controller('clinical/visits')
export class SigningController {
  constructor(
    @Inject(SigningService) private readonly signing: SigningService,
    @Inject(UnsignedService) private readonly unsigned: UnsignedService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalUnsigned)
  @Get('unsigned')
  own(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<UnsignedVisits> {
    return this.unsigned.own({ scope, principal, permissions: this.permissions });
  }

  @RequirePermission('clinical.setup.manage')
  @Contract(clinicalUnsignedByDoctor)
  @Get('unsigned/by-doctor')
  byDoctor(@CurrentScope() scope: RequestScope): Promise<UnsignedByDoctor> {
    return this.unsigned.byDoctor(scope);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalDeleteEmpty)
  @HttpCode(200)
  @Post('delete-empty')
  deleteEmpty(
    @Body() { visitIds }: RequestBody<typeof clinicalDeleteEmpty>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DeletedVisits> {
    const who = { scope, principal, permissions: this.permissions };
    return this.signing.deleteEmpty(who, visitIds, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalVisitSign)
  @HttpCode(200)
  @Post(':id/sign')
  sign(
    @Param() { id }: RequestParams<typeof clinicalVisitSign>,
    @Body() body: RequestBody<typeof clinicalVisitSign>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Visit> {
    const who = { scope, principal, permissions: this.permissions };
    return this.signing.sign(who, id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalAddendumAdd)
  @HttpCode(200)
  @Post(':id/addenda')
  addAddendum(
    @Param() { id }: RequestParams<typeof clinicalAddendumAdd>,
    @Body() body: RequestBody<typeof clinicalAddendumAdd>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Addendum> {
    const who = { scope, principal, permissions: this.permissions };
    return this.signing.addAddendum(who, id, body, request.requestId);
  }
}
