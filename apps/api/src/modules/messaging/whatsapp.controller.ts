// «واتساب العيادة» and the opt-in card (slice A-09-02). The clinic's number is its owner's alone
// (spec A-09, Permissions): every route but the card needs `clinic.settings.manage`, which only the
// owner's role holds and nobody can be given. Support reads the state without a number and the risk
// text; never the QR, a trial nor the card, which shows the number.
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import {
  messagingOptIn,
  type OptInPoster,
  type RequestBody,
  type RequestParams,
  type WhatsAppQr,
  type WhatsAppRisk,
  type WhatsAppState,
  type WhatsAppTest,
  type WhatsAppUnlinked,
  whatsappLink,
  whatsappQr,
  whatsappResume,
  whatsappRisk,
  whatsappState,
  whatsappStopLinking,
  whatsappTestRead,
  whatsappTestStart,
  whatsappUnlink,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  NotInSupportSession,
  type Principal,
  type RequestScope,
  RequireEntitlement,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { ClinicNumber } from './clinic-number.service.ts';
import { WHATSAPP_FEATURE } from './opt-ins.ts';
import { Trials } from './trials.service.ts';

@Controller('messaging')
export class WhatsAppController {
  constructor(
    @Inject(ClinicNumber) private readonly number: ClinicNumber,
    @Inject(Trials) private readonly trials: Trials,
  ) {}

  @RequirePermission('clinic.settings.manage')
  @Contract(whatsappState)
  @Get('whatsapp')
  state(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<WhatsAppState> {
    return this.number.read(scope, principal.support !== undefined);
  }

  @RequirePermission('clinic.settings.manage')
  @Contract(whatsappRisk)
  @Get('whatsapp/risk')
  risk(): WhatsAppRisk {
    return this.number.risk();
  }

  @RequirePermission('clinic.settings.manage')
  @RequireEntitlement(WHATSAPP_FEATURE)
  @Contract(whatsappLink)
  @HttpCode(200)
  @Post('whatsapp/link')
  link(
    @Body() body: RequestBody<typeof whatsappLink>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<WhatsAppState> {
    return this.number.link(scope, body, request.requestId);
  }

  @RequirePermission('clinic.settings.manage')
  @RequireEntitlement(WHATSAPP_FEATURE)
  @NotInSupportSession()
  @Contract(whatsappQr)
  @Get('whatsapp/qr')
  qr(@CurrentScope() scope: RequestScope): Promise<WhatsAppQr> {
    return this.number.qr(scope);
  }

  @RequirePermission('clinic.settings.manage')
  @Contract(whatsappStopLinking)
  @Delete('whatsapp/link')
  stopLinking(
    @Body() body: RequestBody<typeof whatsappStopLinking>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<WhatsAppState> {
    return this.number.stopLinking(scope, body.expectVersion, request.requestId);
  }

  @RequirePermission('clinic.settings.manage')
  @Contract(whatsappUnlink)
  @Delete('whatsapp')
  unlink(
    @Body() body: RequestBody<typeof whatsappUnlink>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<WhatsAppUnlinked> {
    return this.number.unlink(scope, body.expectVersion, request.requestId);
  }

  @RequirePermission('clinic.settings.manage')
  @Contract(whatsappResume)
  @HttpCode(200)
  @Post('whatsapp/resume')
  resume(
    @Body() body: RequestBody<typeof whatsappResume>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<WhatsAppState> {
    return this.number.resume(scope, body.expectVersion, request.requestId);
  }

  @RequirePermission('clinic.settings.manage')
  @RequireEntitlement(WHATSAPP_FEATURE)
  @Contract(whatsappTestStart)
  @Post('whatsapp/test')
  startTrial(
    @Body() body: RequestBody<typeof whatsappTestStart>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<WhatsAppTest> {
    return this.trials.start(scope, body.commandId, request.requestId);
  }

  @RequirePermission('clinic.settings.manage')
  @NotInSupportSession()
  @Contract(whatsappTestRead)
  @Get('whatsapp/test/:id')
  readTrial(
    @Param() params: RequestParams<typeof whatsappTestRead>,
    @CurrentScope() scope: RequestScope,
  ): Promise<WhatsAppTest> {
    return this.trials.read(scope, params.id);
  }

  @RequirePermission('messages.view')
  @NotInSupportSession()
  @Contract(messagingOptIn)
  @Get('opt-in')
  optIn(@CurrentScope() scope: RequestScope): Promise<OptInPoster> {
    return this.number.optInPoster(scope);
  }
}
