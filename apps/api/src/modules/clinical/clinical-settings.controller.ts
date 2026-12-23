// The clinical settings' routes (spec A-07 criteria 9, 21, 56; slice A-07-03; the screen contract's
// «الإعدادات السريرية» rows), for `clinical.setup.manage` (the owner; a support session reads).
import { Body, Controller, Get, HttpCode, Inject, Post, Put, Query } from '@nestjs/common';
import {
  type ClinicalSettings,
  type ClinicalSettingsChanges,
  clinicalSettingsAcceptPlatform,
  clinicalSettingsChanges,
  clinicalSettingsGet,
  clinicalSettingsUpdate,
  type RequestBody,
  type RequestQuery,
} from '@shifa/contracts';
import { CurrentScope, type RequestScope, RequirePermission } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { ClinicalSettingsService } from './clinical-settings.service.ts';

@Controller('clinical/settings')
export class ClinicalSettingsController {
  constructor(
    @Inject(ClinicalSettingsService) private readonly settings: ClinicalSettingsService,
  ) {}

  @RequirePermission('clinical.setup.manage')
  @Contract(clinicalSettingsGet)
  @Get()
  read(@CurrentScope() scope: RequestScope): Promise<ClinicalSettings> {
    return this.settings.read(scope);
  }

  @RequirePermission('clinical.setup.manage')
  @Contract(clinicalSettingsUpdate)
  @Put()
  update(
    @Body() body: RequestBody<typeof clinicalSettingsUpdate>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicalSettings> {
    return this.settings.update(scope, body, request.requestId);
  }

  @RequirePermission('clinical.setup.manage')
  @Contract(clinicalSettingsAcceptPlatform)
  @HttpCode(200)
  @Post('accept-platform-version')
  acceptPlatform(
    @Body() body: RequestBody<typeof clinicalSettingsAcceptPlatform>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicalSettings> {
    return this.settings.acceptPlatform(scope, body, request.requestId);
  }

  @RequirePermission('clinical.setup.manage')
  @Contract(clinicalSettingsChanges)
  @Get('changes')
  changes(
    @Query() query: RequestQuery<typeof clinicalSettingsChanges>,
    @CurrentScope() scope: RequestScope,
  ): Promise<ClinicalSettingsChanges> {
    return this.settings.changes(scope, query.before);
  }
}
