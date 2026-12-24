// A clinic's public address, read and changed by the super admin (spec A-11a criteria 7, 44; slice
// A-11a-02; its field on the clinic's page comes with A-11a-03).
import { Body, Controller, Get, Inject, Param, Put } from '@nestjs/common';
import {
  type ClinicPublicAddress,
  platformClinicAddress,
  platformClinicAddressChange,
  type RequestBody,
  type RequestParams,
} from '@shifa/contracts';
import { CurrentPrincipal, PlatformAdmin, type Principal } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { ClinicAddressService } from './clinic-address.service.ts';

@Controller('platform/clinics/:id/public-address')
export class ClinicAddressController {
  constructor(@Inject(ClinicAddressService) private readonly addresses: ClinicAddressService) {}

  @PlatformAdmin()
  @Contract(platformClinicAddress)
  @Get()
  read(
    @Param() params: RequestParams<typeof platformClinicAddress>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicPublicAddress> {
    return this.addresses.read(principal, params.id, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformClinicAddressChange)
  @Put()
  change(
    @Param() params: RequestParams<typeof platformClinicAddressChange>,
    @Body() body: RequestBody<typeof platformClinicAddressChange>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicPublicAddress> {
    return this.addresses.change(principal, params.id, body, request.requestId);
  }
}
