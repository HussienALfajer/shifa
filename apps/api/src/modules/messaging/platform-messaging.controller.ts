// Messaging for the super admin (slice A-09-02; PLT-16, PLT-17): a clinic's health and its stop, the
// platform's number, the clinics that need attention and the stop of every clinic's sending.
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import {
  type ClinicMessaging,
  type ClinicMessagingStopped,
  clinicMessaging,
  clinicMessagingStop,
  type PlatformMessaging,
  platformMessaging,
  platformMessagingStopAll,
  platformNumberLink,
  platformNumberQr,
  platformNumberUnlink,
  type RequestBody,
  type RequestParams,
  type WhatsAppQr,
} from '@shifa/contracts';
import { CurrentPrincipal, PlatformAdmin, type Principal } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { ClinicMessagingAdmin } from './clinic-messaging.service.ts';
import { PlatformMessagingAdmin } from './platform-messaging.service.ts';

@Controller('platform')
export class PlatformMessagingController {
  constructor(
    @Inject(ClinicMessagingAdmin) private readonly clinics: ClinicMessagingAdmin,
    @Inject(PlatformMessagingAdmin) private readonly platform: PlatformMessagingAdmin,
  ) {}

  @PlatformAdmin()
  @Contract(clinicMessaging)
  @Get('clinics/:id/messaging')
  clinic(
    @Param() params: RequestParams<typeof clinicMessaging>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicMessaging> {
    return this.clinics.view(principal, params.id, request.requestId);
  }

  @PlatformAdmin()
  @Contract(clinicMessagingStop)
  @Put('clinics/:id/messaging/stop')
  stopClinic(
    @Param() params: RequestParams<typeof clinicMessagingStop>,
    @Body() body: RequestBody<typeof clinicMessagingStop>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicMessagingStopped> {
    return this.clinics.setStopped(principal, params.id, body, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformMessaging)
  @Get('messaging')
  view(
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlatformMessaging> {
    return this.platform.view(principal, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformNumberLink)
  @HttpCode(200)
  @Post('messaging/link')
  link(
    @Body() body: RequestBody<typeof platformNumberLink>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlatformMessaging> {
    return this.platform.link(principal, body, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformNumberUnlink)
  @Delete('messaging/link')
  unlink(
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlatformMessaging> {
    return this.platform.unlink(principal, request.requestId);
  }

  @PlatformAdmin()
  @Contract(platformNumberQr)
  @Get('messaging/qr')
  qr(): Promise<WhatsAppQr> {
    return this.platform.qr();
  }

  @PlatformAdmin()
  @Contract(platformMessagingStopAll)
  @Put('messaging/stop-all')
  stopAll(
    @Body() body: RequestBody<typeof platformMessagingStopAll>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PlatformMessaging> {
    return this.platform.setStoppedAll(principal, body, request.requestId);
  }
}
