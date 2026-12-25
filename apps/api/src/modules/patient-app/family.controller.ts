// «عائلتي» (spec A-11b criteria 7 to 11, 37 to 39, 44, 71 to 73; slice A-11b-04): the people of the
// account, the charts on its proven number, and an adult's consent.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import {
  type AccountPerson,
  type ChartLink,
  type ConsentCode,
  type FileViewerList,
  type FoundChartList,
  type PersonList,
  patientChartLink,
  patientChartsFound,
  patientConsentCodeEnd,
  patientConsentCodeGive,
  patientConsentCodeType,
  patientConsentEnd,
  patientFileViewers,
  patientLinkEnd,
  patientPersonAdd,
  patientPersonChange,
  patientPersonRemove,
  patientPersons,
  patientSelfSave,
  type RequestBody,
  type RequestParams,
} from '@shifa/contracts';
import { CurrentPatient, PatientOnly, type PatientPrincipal } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { Consents } from './consents.service.ts';
import { Families } from './families.service.ts';
import { FoundCharts } from './found-charts.service.ts';

@Controller('patient')
export class FamilyController {
  constructor(
    @Inject(Families) private readonly families: Families,
    @Inject(FoundCharts) private readonly charts: FoundCharts,
  ) {}

  @PatientOnly()
  @Contract(patientPersons)
  @Get('persons')
  persons(@CurrentPatient() patient: PatientPrincipal): Promise<PersonList> {
    return this.families.list(patient);
  }

  @PatientOnly()
  @Contract(patientPersonAdd)
  @Post('persons')
  add(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() body: RequestBody<typeof patientPersonAdd>,
  ): Promise<AccountPerson> {
    return this.families.add(patient, body);
  }

  @PatientOnly()
  @Contract(patientSelfSave)
  @Put('persons/self')
  self(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() body: RequestBody<typeof patientSelfSave>,
    @ClientRequest() request: RequestMeta,
  ): Promise<AccountPerson> {
    return this.families.saveSelf(patient, body, request.requestId);
  }

  @PatientOnly()
  @Contract(patientPersonChange)
  @Patch('persons/:id')
  change(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientPersonChange>,
    @Body() body: RequestBody<typeof patientPersonChange>,
    @ClientRequest() request: RequestMeta,
  ): Promise<AccountPerson> {
    return this.families.change(patient, params.id, body, request.requestId);
  }

  @PatientOnly()
  @Contract(patientPersonRemove)
  @HttpCode(204)
  @Delete('persons/:id')
  remove(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientPersonRemove>,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    return this.families.remove(patient, params.id, request.requestId);
  }

  @PatientOnly()
  @Contract(patientChartsFound)
  @Get('charts/found')
  found(@CurrentPatient() patient: PatientPrincipal): Promise<FoundChartList> {
    return this.charts.list(patient);
  }

  @PatientOnly()
  @Contract(patientChartLink)
  @HttpCode(200)
  @Post('charts/found/:id/link')
  link(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientChartLink>,
    @Body() body: RequestBody<typeof patientChartLink>,
    @ClientRequest() request: RequestMeta,
  ): Promise<ChartLink> {
    return this.charts.link(patient, params.id, body, request.requestId);
  }

  @PatientOnly()
  @Contract(patientLinkEnd)
  @HttpCode(204)
  @Delete('links/:id')
  unlink(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientLinkEnd>,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    return this.families.unlink(patient, params.id, request.requestId);
  }
}

@Controller('patient')
export class ConsentController {
  constructor(@Inject(Consents) private readonly consents: Consents) {}

  @PatientOnly()
  @Contract(patientConsentCodeType)
  @HttpCode(200)
  @Post('persons/:id/consent')
  type(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientConsentCodeType>,
    @Body() body: RequestBody<typeof patientConsentCodeType>,
    @ClientRequest() request: RequestMeta,
  ): Promise<AccountPerson> {
    return this.consents.type(patient, params.id, body, request.requestId);
  }

  @PatientOnly()
  @Contract(patientConsentCodeGive)
  @Post('consents/codes')
  give(
    @CurrentPatient() patient: PatientPrincipal,
    @Body() body: RequestBody<typeof patientConsentCodeGive>,
  ): Promise<ConsentCode> {
    return this.consents.give(patient, body.commandId);
  }

  @PatientOnly()
  @Contract(patientConsentCodeEnd)
  @HttpCode(204)
  @Delete('consents/codes/current')
  endCode(@CurrentPatient() patient: PatientPrincipal): Promise<void> {
    return this.consents.endCode(patient);
  }

  @PatientOnly()
  @Contract(patientFileViewers)
  @Get('consents')
  viewers(@CurrentPatient() patient: PatientPrincipal): Promise<FileViewerList> {
    return this.consents.viewers(patient);
  }

  @PatientOnly()
  @Contract(patientConsentEnd)
  @HttpCode(200)
  @Post('consents/:id/end')
  end(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientConsentEnd>,
    @Body() _body: RequestBody<typeof patientConsentEnd>,
    @ClientRequest() request: RequestMeta,
  ): Promise<FileViewerList> {
    return this.consents.end(patient, params.id, request.requestId);
  }
}
