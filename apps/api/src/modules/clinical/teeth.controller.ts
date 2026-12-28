// The dental chart (spec B-01a, Permissions; slice B-01-02). Reading is of `clinical.notes.view`, as
// a visit's; writing asks it too, since every answer carries the mouth, and the clinic's
// `pack.dental`; who records in which visit is decided in the service (teeth-access.ts). A bar of
// favourites is of who writes notes.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, Query } from '@nestjs/common';
import {
  clinicalMouth,
  clinicalTeethWrite,
  type DentalFavourites,
  type Mouth,
  meDentalFavourites,
  meDentalFavouritesPut,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
  type WriteTeethResult,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequireEntitlement,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { DentalFavouritesService } from './dental-favourites.service.ts';
import { TeethService } from './teeth.service.ts';
import { DENTAL_PACK } from './teeth-access.ts';

@Controller('clinical')
export class TeethController {
  constructor(
    @Inject(TeethService) private readonly teeth: TeethService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.notes.view')
  @Contract(clinicalMouth)
  @Get('patients/:id/teeth')
  read(
    @Param() params: RequestParams<typeof clinicalMouth>,
    @Query() query: RequestQuery<typeof clinicalMouth>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Mouth> {
    const who = { scope, principal, permissions: this.permissions };
    return this.teeth.read(who, params.id, query.visitId, request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(clinicalTeethWrite)
  @HttpCode(200)
  @Post('visits/:id/teeth')
  write(
    @Param() params: RequestParams<typeof clinicalTeethWrite>,
    @Body() body: RequestBody<typeof clinicalTeethWrite>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<WriteTeethResult> {
    const who = { scope, principal, permissions: this.permissions };
    return this.teeth.write(who, params.id, body, request.requestId);
  }
}

@Controller('me/dental-favourites')
export class DentalFavouritesController {
  constructor(
    @Inject(DentalFavouritesService) private readonly favourites: DentalFavouritesService,
  ) {}

  @RequirePermission('clinical.notes.write')
  @Contract(meDentalFavourites)
  @Get()
  read(@CurrentScope() scope: RequestScope): Promise<DentalFavourites> {
    return this.favourites.read(scope);
  }

  @RequirePermission('clinical.notes.write')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(meDentalFavouritesPut)
  @Put()
  replace(
    @Body() body: RequestBody<typeof meDentalFavouritesPut>,
    @CurrentScope() scope: RequestScope,
  ): Promise<DentalFavourites> {
    return this.favourites.replace(scope, body);
  }
}
