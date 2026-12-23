// The letterhead's routes (spec A-08 criteria 28, 29, 51; slice A-08-02), for
// `clinic.settings.manage` (the owner; a support session reads).
import { Body, Controller, Get, Header, Inject, Put, StreamableFile } from '@nestjs/common';
import {
  clinicPrintLogo,
  clinicPrintSettings,
  clinicPrintSettingsSave,
  type PrintSettings,
  type RequestBody,
} from '@shifa/contracts';
import { CurrentScope, type RequestScope, RequirePermission } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { PrintSettingsService } from './print-settings.service.ts';

@Controller('clinic/print-settings')
export class PrintSettingsController {
  constructor(@Inject(PrintSettingsService) private readonly settings: PrintSettingsService) {}

  @RequirePermission('clinic.settings.manage')
  @Contract(clinicPrintSettings)
  @Get()
  read(@CurrentScope() scope: RequestScope): Promise<PrintSettings> {
    return this.settings.read(scope);
  }

  @RequirePermission('clinic.settings.manage')
  @Contract(clinicPrintSettingsSave)
  @Put()
  save(
    @Body() body: RequestBody<typeof clinicPrintSettingsSave>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<PrintSettings> {
    return this.settings.save(scope, body, request.requestId);
  }

  @RequirePermission('clinic.settings.manage')
  @Contract(clinicPrintLogo)
  @Header('content-security-policy', "default-src 'none'")
  @Header('cross-origin-resource-policy', 'same-origin')
  @Header('x-content-type-options', 'nosniff')
  @Get('logo')
  async logo(@CurrentScope() scope: RequestScope): Promise<StreamableFile> {
    const { bytes, mime } = await this.settings.logo(scope);
    return new StreamableFile(bytes, { type: mime, length: bytes.length });
  }
}
