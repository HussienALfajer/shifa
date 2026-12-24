// The drug routes (spec A-08 criteria 2–4, 42, 45, 54; slice A-08-02; the screen contract's «الوصفة»,
// «قوالبي وباقاتي» and «أدوية العيادة» rows). Writing with drugs is `clinical.notes.write`. The search
// and the clinic's list serve the owner too (`clinical.setup.manage`): a route names one key, so
// those carry the one every member holds and the handler asks for either of the two.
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
  Query,
} from '@nestjs/common';
import {
  type ClinicDrug,
  type ClinicDrugs,
  clinicalClinicDrugAdd,
  clinicalClinicDrugChange,
  clinicalClinicDrugsSearch,
  clinicalDrugsSearch,
  clinicalDrugsStart,
  clinicalReportWording,
  clinicalRxTemplates,
  type DrugSearchResult,
  type DrugStart,
  type FavouriteDrugs,
  meFavouriteDrugPut,
  meFavouriteDrugRemove,
  meFavouriteDrugs,
  type PlatformRxTemplates,
  type ReportWordings,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  ReadInBody,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { assertUsesDrugs, ClinicDrugsService } from './clinic-drugs.service.ts';
import { DrugFavouritesService } from './drug-favourites.service.ts';
import { DrugsService } from './drugs.service.ts';

@Controller('clinical')
export class DrugsController {
  constructor(
    @Inject(DrugsService) private readonly drugs: DrugsService,
    @Inject(ClinicDrugsService) private readonly clinicDrugs: ClinicDrugsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalDrugsStart)
  @Get('drugs/start')
  start(@CurrentScope() scope: RequestScope): Promise<DrugStart> {
    return this.drugs.start(scope);
  }

  @RequirePermission('clinic.capabilities.view')
  @Contract(clinicalDrugsSearch)
  @ReadInBody()
  @HttpCode(200)
  @Post('drugs/search')
  search(
    @Body() body: RequestBody<typeof clinicalDrugsSearch>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DrugSearchResult> {
    const who = { scope, principal, permissions: this.permissions };
    assertUsesDrugs(who);
    return this.drugs.search(who, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalRxTemplates)
  @Get('rx-templates')
  rxTemplates(@CurrentScope() scope: RequestScope): Promise<PlatformRxTemplates> {
    return this.drugs.rxTemplates(scope);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalReportWording)
  @Get('report-wording')
  reportWording(
    @Query() query: RequestQuery<typeof clinicalReportWording>,
    @CurrentScope() scope: RequestScope,
  ): Promise<ReportWordings> {
    return this.drugs.reportWording(scope, query.kind);
  }

  @RequirePermission('clinic.capabilities.view')
  @Contract(clinicalClinicDrugsSearch)
  @ReadInBody()
  @HttpCode(200)
  @Post('clinic-drugs/search')
  clinicSearch(
    @Body() body: RequestBody<typeof clinicalClinicDrugsSearch>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClinicDrugs> {
    return this.clinicDrugs.search({ scope, principal, permissions: this.permissions }, body);
  }

  @RequirePermission('clinic.capabilities.view')
  @Contract(clinicalClinicDrugAdd)
  @HttpCode(200)
  @Post('clinic-drugs')
  clinicAdd(
    @Body() body: RequestBody<typeof clinicalClinicDrugAdd>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicDrug> {
    const who = { scope, principal, permissions: this.permissions };
    return this.clinicDrugs.add(who, body, request.requestId);
  }

  @RequirePermission('clinic.capabilities.view')
  @Contract(clinicalClinicDrugChange)
  @Patch('clinic-drugs/:id')
  clinicChange(
    @Param() params: RequestParams<typeof clinicalClinicDrugChange>,
    @Body() body: RequestBody<typeof clinicalClinicDrugChange>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ClinicDrug> {
    const who = { scope, principal, permissions: this.permissions };
    return this.clinicDrugs.change(who, params.id, body, request.requestId);
  }
}

@Controller('me/favourite-drugs')
export class DrugFavouritesController {
  constructor(@Inject(DrugFavouritesService) private readonly favourites: DrugFavouritesService) {}

  @RequirePermission('clinical.notes.write')
  @Contract(meFavouriteDrugs)
  @Get()
  list(@CurrentScope() scope: RequestScope): Promise<FavouriteDrugs> {
    return this.favourites.list(scope);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(meFavouriteDrugPut)
  @HttpCode(204)
  @Put(':source/:drugId')
  put(
    @Param() params: RequestParams<typeof meFavouriteDrugPut>,
    @Body() body: RequestBody<typeof meFavouriteDrugPut>,
    @CurrentScope() scope: RequestScope,
  ): Promise<void> {
    return this.favourites.put(scope, params, body.dose);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(meFavouriteDrugRemove)
  @HttpCode(204)
  @Delete(':source/:drugId')
  remove(
    @Param() params: RequestParams<typeof meFavouriteDrugRemove>,
    @CurrentScope() scope: RequestScope,
  ): Promise<void> {
    return this.favourites.remove(scope, params);
  }
}
