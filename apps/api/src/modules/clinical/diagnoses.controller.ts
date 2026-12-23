// The diagnosis routes (spec A-07 criteria 11–13, 37, 39, 40; slice A-07-04; the screen contract's
// «منتقي التشخيص» rows), for `clinical.notes.write` (the doctor). The services decide whose visit it
// is, its state and whether the member sees the chart.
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
  clinicalDiagnosesSearch,
  clinicalDiagnosesStart,
  clinicalDiagnosisAdd,
  clinicalDiagnosisChange,
  clinicalDiagnosisRemove,
  clinicalProblemResolve,
  type Diagnosis,
  type DiagnosisSearchResult,
  type DiagnosisStart,
  type FavouriteDiagnosis,
  meDiagnosisFavouriteAdd,
  meDiagnosisFavouriteAddText,
  meDiagnosisFavouriteRemove,
  type Problem,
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
import { DiagnosesService } from './diagnoses.service.ts';
import { ProblemsService } from './problems.service.ts';

@Controller('clinical')
export class DiagnosesController {
  constructor(
    @Inject(DiagnosesService) private readonly diagnoses: DiagnosesService,
    @Inject(ProblemsService) private readonly problems: ProblemsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalDiagnosesStart)
  @Get('diagnoses/start')
  start(
    @Query() query: RequestQuery<typeof clinicalDiagnosesStart>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DiagnosisStart> {
    const who = { scope, principal, permissions: this.permissions };
    return this.problems.start(who, query.patientId, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalDiagnosesSearch)
  @HttpCode(200)
  @Post('diagnoses/search')
  search(
    @Body() body: RequestBody<typeof clinicalDiagnosesSearch>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DiagnosisSearchResult> {
    const who = { scope, principal, permissions: this.permissions };
    return this.diagnoses.search(who, body);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalDiagnosisAdd)
  @HttpCode(200)
  @Post('visits/:id/diagnoses')
  add(
    @Param() params: RequestParams<typeof clinicalDiagnosisAdd>,
    @Body() body: RequestBody<typeof clinicalDiagnosisAdd>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Diagnosis> {
    const who = { scope, principal, permissions: this.permissions };
    return this.diagnoses.add(who, params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalDiagnosisChange)
  @Patch('visits/:id/diagnoses/:diagnosisId')
  change(
    @Param() params: RequestParams<typeof clinicalDiagnosisChange>,
    @Body() body: RequestBody<typeof clinicalDiagnosisChange>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Diagnosis> {
    const who = { scope, principal, permissions: this.permissions };
    return this.diagnoses.change(who, params.id, params.diagnosisId, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalDiagnosisRemove)
  @HttpCode(204)
  @Delete('visits/:id/diagnoses/:diagnosisId')
  remove(
    @Param() params: RequestParams<typeof clinicalDiagnosisRemove>,
    @Query() query: RequestQuery<typeof clinicalDiagnosisRemove>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    const who = { scope, principal, permissions: this.permissions };
    const { id, diagnosisId } = params;
    return this.diagnoses.remove(who, id, diagnosisId, query.expectVersion, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(clinicalProblemResolve)
  @HttpCode(200)
  @Post('problems/:id/resolve')
  resolve(
    @Param() params: RequestParams<typeof clinicalProblemResolve>,
    @Body() body: RequestBody<typeof clinicalProblemResolve>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Problem> {
    const who = { scope, principal, permissions: this.permissions };
    return this.problems.resolve(who, params.id, body, request.requestId);
  }
}

@Controller('me/diagnosis-favourites')
export class DiagnosisFavouritesController {
  constructor(@Inject(ProblemsService) private readonly problems: ProblemsService) {}

  @RequirePermission('clinical.notes.write')
  @Contract(meDiagnosisFavouriteAdd)
  @HttpCode(204)
  @Put(':code')
  add(
    @Param() params: RequestParams<typeof meDiagnosisFavouriteAdd>,
    @CurrentScope() scope: RequestScope,
  ): Promise<void> {
    return this.problems.favourite(scope, params.code);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(meDiagnosisFavouriteAddText)
  @HttpCode(200)
  @Post()
  addText(
    @Body() body: RequestBody<typeof meDiagnosisFavouriteAddText>,
    @CurrentScope() scope: RequestScope,
  ): Promise<FavouriteDiagnosis> {
    return this.problems.favouriteText(scope, body.text);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(meDiagnosisFavouriteRemove)
  @HttpCode(204)
  @Delete(':code')
  remove(
    @Param() params: RequestParams<typeof meDiagnosisFavouriteRemove>,
    @CurrentScope() scope: RequestScope,
  ): Promise<void> {
    return this.problems.unfavourite(scope, params.code);
  }
}
