// «ظهوري للمرضى» (spec A-11a criteria 8, 9, 47; slice A-11a-02): a doctor's own, never opened or
// changed by a support session.
import { Body, Controller, Delete, Get, Inject, Param, Put, Query } from '@nestjs/common';
import {
  type DoctorPublicProfile,
  myPublicProfile,
  myPublicProfileAgree,
  myPublicProfilePhoto,
  myPublicProfilePhotoRemove,
  myPublicProfileText,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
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
import { assertOwnSession } from '../verification/index.ts';
import { MyProfileService } from './my-profile.service.ts';

@Controller('me/public-profile')
export class MyProfileController {
  constructor(@Inject(MyProfileService) private readonly profile: MyProfileService) {}

  @RequirePermission('clinical.notes.write')
  @Contract(myPublicProfile)
  @Get()
  read(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DoctorPublicProfile> {
    assertOwnSession(principal);
    return this.profile.read(scope);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(myPublicProfileAgree)
  @Put('clinics/:clinicId')
  agree(
    @Param() params: RequestParams<typeof myPublicProfileAgree>,
    @Body() body: RequestBody<typeof myPublicProfileAgree>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DoctorPublicProfile> {
    assertOwnSession(principal);
    return this.profile.agree(scope, params.clinicId, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(myPublicProfileText)
  @Put('text')
  text(
    @Body() body: RequestBody<typeof myPublicProfileText>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DoctorPublicProfile> {
    assertOwnSession(principal);
    return this.profile.text(scope, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(myPublicProfilePhoto)
  @Put('photo')
  photo(
    @Query() query: RequestQuery<typeof myPublicProfilePhoto>,
    @Body() bytes: Buffer,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DoctorPublicProfile> {
    assertOwnSession(principal);
    return this.profile.photo(scope, query, bytes, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(myPublicProfilePhotoRemove)
  @Delete('photo')
  removePhoto(
    @Query() query: RequestQuery<typeof myPublicProfilePhotoRemove>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DoctorPublicProfile> {
    assertOwnSession(principal);
    return this.profile.removePhoto(scope, query, request.requestId);
  }
}
