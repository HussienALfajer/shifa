// The prescription routes (spec A-08 criteria 5–16, 37–42, 45; slice A-08-03; the screen contract's
// «الوصفة», «إصدار الوصفة» and «قوالبي وباقاتي» rows). Reading a draft is `clinical.notes.view` and the
// visit's own visibility; writing it, and the page as it would be issued, its doctor's.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type AcknowledgedLine,
  clinicalAllergyAcknowledge,
  clinicalLastPrescription,
  clinicalPrescriptionAdd,
  clinicalPrescriptionDiscard,
  clinicalPrescriptionGet,
  clinicalPrescriptionSave,
  type LastPrescription,
  type MyRxTemplate,
  type MyRxTemplates,
  meRxTemplateAdd,
  meRxTemplateChange,
  meRxTemplateRemove,
  meRxTemplates,
  type Prescription,
  type PrescriptionPage,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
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
import { PrescriptionsService } from './prescriptions.service.ts';
import { RxTemplatesService } from './rx-templates.service.ts';
import type { ClinicalWho } from './visit-access.ts';

@Controller('clinical')
export class PrescriptionsController {
  constructor(
    @Inject(PrescriptionsService) private readonly prescriptions: PrescriptionsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalPrescriptionAdd)
  @HttpCode(200)
  @Post('visits/:id/prescriptions')
  add(
    @Param() params: RequestParams<typeof clinicalPrescriptionAdd>,
    @Body() body: RequestBody<typeof clinicalPrescriptionAdd>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Prescription> {
    const who = this.#who(scope, principal);
    return this.prescriptions.add(who, params.id, body.commandId, request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @Contract(clinicalPrescriptionGet)
  @Get('prescriptions/:id')
  get(
    @Param() params: RequestParams<typeof clinicalPrescriptionGet>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PrescriptionPage> {
    return this.prescriptions.get(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalPrescriptionSave)
  @Put('prescriptions/:id')
  save(
    @Param() params: RequestParams<typeof clinicalPrescriptionSave>,
    @Body() body: RequestBody<typeof clinicalPrescriptionSave>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Prescription> {
    const who = this.#who(scope, principal);
    return this.prescriptions.save(who, params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalPrescriptionDiscard)
  @HttpCode(204)
  @Delete('prescriptions/:id')
  discard(
    @Param() params: RequestParams<typeof clinicalPrescriptionDiscard>,
    @Query() query: RequestQuery<typeof clinicalPrescriptionDiscard>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    const who = this.#who(scope, principal);
    return this.prescriptions.discard(who, params.id, query.expectVersion, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalAllergyAcknowledge)
  @Put('prescriptions/:id/lines/:lineId/acknowledgement')
  acknowledge(
    @Param() params: RequestParams<typeof clinicalAllergyAcknowledge>,
    @Body() body: RequestBody<typeof clinicalAllergyAcknowledge>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AcknowledgedLine> {
    const who = this.#who(scope, principal);
    return this.prescriptions.acknowledge(who, params, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalLastPrescription)
  @Get('patients/:id/last-prescription')
  last(
    @Param() params: RequestParams<typeof clinicalLastPrescription>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<LastPrescription> {
    return this.prescriptions.last(this.#who(scope, principal), params.id, request.requestId);
  }

  #who(scope: RequestScope, principal: Principal): ClinicalWho {
    return { scope, principal, permissions: this.permissions };
  }
}

@Controller('me/prescription-templates')
export class RxTemplatesController {
  constructor(@Inject(RxTemplatesService) private readonly templates: RxTemplatesService) {}

  @RequirePermission('clinical.notes.write')
  @Contract(meRxTemplates)
  @Get()
  list(@CurrentScope() scope: RequestScope): Promise<MyRxTemplates> {
    return this.templates.list(scope);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(meRxTemplateAdd)
  @HttpCode(200)
  @Post()
  add(
    @Body() body: RequestBody<typeof meRxTemplateAdd>,
    @CurrentScope() scope: RequestScope,
  ): Promise<MyRxTemplate> {
    return this.templates.add(scope, body);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(meRxTemplateChange)
  @Put(':id')
  change(
    @Param() params: RequestParams<typeof meRxTemplateChange>,
    @Body() body: RequestBody<typeof meRxTemplateChange>,
    @CurrentScope() scope: RequestScope,
  ): Promise<MyRxTemplate> {
    return this.templates.change(scope, params.id, body);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(meRxTemplateRemove)
  @HttpCode(204)
  @Delete(':id')
  remove(
    @Param() params: RequestParams<typeof meRxTemplateRemove>,
    @Query() query: RequestQuery<typeof meRxTemplateRemove>,
    @CurrentScope() scope: RequestScope,
  ): Promise<void> {
    return this.templates.remove(scope, params.id, query.expectVersion);
  }
}
