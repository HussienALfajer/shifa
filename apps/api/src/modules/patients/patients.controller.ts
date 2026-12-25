// The chart routes (spec A-03; slices A-03-02 to A-03-07). Every handler takes the scope the
// guard checked (@CurrentScope()) and nothing else decides the clinic. Paths carry chart ids only;
// names, phones and dates travel in bodies. The member's roles in the scope and the keys behind a
// summary's `allowed` come from the principal (A-03-07); "my patients only" is applied in the
// services, inside each transaction.
import {
  Body,
  Controller,
  ForbiddenException,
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
  type ChartReadPage,
  type DuplicateCandidates,
  type MyPatientsImpact,
  type PatientChart,
  type PatientCount,
  type PatientDoctors,
  type PatientFamily,
  type PatientMergePreview,
  type PatientMergeResult,
  type PatientSearchResults,
  patientsArchive,
  patientsCount,
  patientsCreate,
  patientsDoctors,
  patientsDuplicates,
  patientsFamily,
  patientsGet,
  patientsMerge,
  patientsMergePreview,
  patientsMyPatientsImpact,
  patientsOnlineBooking,
  patientsReads,
  patientsRecent,
  patientsRestore,
  patientsSearch,
  patientsUpdate,
  type RecentPatients,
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
import type { MemberAccess } from './charts.ts';
import { rolesInScope } from './fields/fields.controller.ts';
import { PatientLinksService } from './links.service.ts';
import { PatientMergeService } from './merge.service.ts';
import { PatientsService } from './patients.service.ts';
import { PatientReadsService } from './reads.service.ts';
import { PatientSearchService } from './search.service.ts';

/** A member past a limit is logged by ids (a scraper can be named; never what they typed). */
const limitedLog = (scope: RequestScope, request: RequestMeta) => () => {
  request.logInfo(
    { tenantId: scope.tenantId, userId: scope.userId },
    'patient lookup rate limited',
  );
};

@Controller('patients')
export class PatientsController {
  constructor(
    @Inject(PatientsService) private readonly patients: PatientsService,
    @Inject(PatientReadsService) private readonly reads: PatientReadsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
    @Inject(PatientSearchService) private readonly searches: PatientSearchService,
    @Inject(PatientLinksService) private readonly links: PatientLinksService,
    @Inject(PatientMergeService) private readonly merges: PatientMergeService,
  ) {}

  @RequirePermission('patients.view')
  @Contract(patientsCount)
  @Get('count')
  count(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<PatientCount> {
    return this.reads.count(
      scope,
      rolesInScope(principal, scope),
      this.permissions.holds(principal, 'patients.archive'),
    );
  }

  /** Criterion 25 (A-03-07): the member's own recently opened charts. */
  @RequirePermission('patients.view')
  @Contract(patientsRecent)
  @Get('recent')
  recent(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<RecentPatients> {
    return this.reads.recent(scope, rolesInScope(principal, scope));
  }

  /** Criterion 41 (A-03-07): the owner's settings screen, numbers only. */
  @RequirePermission('clinic.settings.manage')
  @Contract(patientsMyPatientsImpact)
  @Get('my-patients/impact')
  impact(@CurrentScope() scope: RequestScope): Promise<MyPatientsImpact> {
    return this.reads.impact(scope);
  }

  /** Criteria 4–6, 21, 24 (A-03-03): a read by POST, so the term stays out of the URL. */
  @RequirePermission('patients.view')
  @ReadInBody()
  @Contract(patientsSearch)
  @HttpCode(200)
  @Post('search')
  search(
    @Body() body: RequestBody<typeof patientsSearch>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientSearchResults> {
    if (body.includeArchived === true && !this.permissions.holds(principal, 'patients.archive')) {
      throw new ForbiddenException();
    }
    // A-03-08: the merge picker is the owner's.
    if (body.forMerge === true && !this.permissions.holds(principal, 'patients.merge')) {
      throw new ForbiddenException();
    }
    // A member past the limit is logged by ids (a scraper can be named; never the term).
    return this.searches.search(scope, rolesInScope(principal, scope), body, () => {
      request.logInfo(
        { tenantId: scope.tenantId, userId: scope.userId },
        'patient search rate limited',
      );
    });
  }

  /** Criterion 7 (A-03-04): a read by POST, so names and phones stay out of the URL. */
  @RequirePermission('patients.manage')
  @ReadInBody()
  @Contract(patientsDuplicates)
  @HttpCode(200)
  @Post('duplicates')
  duplicates(
    @Body() body: RequestBody<typeof patientsDuplicates>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DuplicateCandidates> {
    const roles = rolesInScope(principal, scope);
    return this.links.duplicates(scope, roles, body, limitedLog(scope, request));
  }

  /** Criteria 9, 29 (A-03-04): a read by POST, so the phone stays out of the URL. */
  @RequirePermission('patients.manage')
  @ReadInBody()
  @Contract(patientsFamily)
  @HttpCode(200)
  @Post('family')
  family(
    @Body() body: RequestBody<typeof patientsFamily>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientFamily> {
    const roles = rolesInScope(principal, scope);
    return this.links.family(scope, roles, body, limitedLog(scope, request));
  }

  /** Criterion 10 (A-03-04): names and `active` only, for those who register. */
  @RequirePermission('patients.manage')
  @Contract(patientsDoctors)
  @Get('doctors')
  doctors(@CurrentScope() scope: RequestScope): Promise<PatientDoctors> {
    return this.links.doctors(scope);
  }

  @RequirePermission('patients.manage')
  @Contract(patientsCreate)
  @Post()
  create(
    @Body() body: RequestBody<typeof patientsCreate>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientChart> {
    return this.patients.create(scope, this.#access(principal, scope), body, request.requestId);
  }

  /** Criteria 12, 18 (A-03-07): writes one `patient.chart_viewed` row. */
  @RequirePermission('patients.view')
  @Contract(patientsGet)
  @Get(':id')
  get(
    @Param() params: RequestParams<typeof patientsGet>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientChart> {
    return this.reads.get(scope, this.#access(principal, scope), params.id, request.requestId);
  }

  /** Criteria 19, 33, 36 (A-03-07): the owner's log of who opened the chart. */
  @RequirePermission('patients.read_log.view')
  @Contract(patientsReads)
  @Get(':id/reads')
  readLog(
    @Param() params: RequestParams<typeof patientsReads>,
    @Query() query: RequestQuery<typeof patientsReads>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ChartReadPage> {
    return this.reads.reads(scope, rolesInScope(principal, scope), params.id, query);
  }

  @RequirePermission('patients.manage')
  @Contract(patientsUpdate)
  @Patch(':id')
  update(
    @Param() params: RequestParams<typeof patientsUpdate>,
    @Body() body: RequestBody<typeof patientsUpdate>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientChart> {
    const access = this.#access(principal, scope);
    return this.patients.update(scope, access, params.id, body, request.requestId);
  }

  /** A-11a criterion 26: whether this patient books online. */
  @RequirePermission('booking.requests.decide')
  @Contract(patientsOnlineBooking)
  @Put(':id/online-booking')
  onlineBooking(
    @Param() params: RequestParams<typeof patientsOnlineBooking>,
    @Body() body: RequestBody<typeof patientsOnlineBooking>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientChart> {
    const access = this.#access(principal, scope);
    return this.patients.onlineBooking(scope, access, params.id, body, request.requestId);
  }

  @RequirePermission('patients.archive')
  @Contract(patientsArchive)
  @HttpCode(200)
  @Post(':id/archive')
  archive(
    @Param() params: RequestParams<typeof patientsArchive>,
    @Body() body: RequestBody<typeof patientsArchive>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientChart> {
    const access = this.#access(principal, scope);
    return this.patients.archive(
      scope,
      access,
      params.id,
      body.expectedUpdatedAt,
      request.requestId,
    );
  }

  @RequirePermission('patients.archive')
  @Contract(patientsRestore)
  @HttpCode(200)
  @Post(':id/restore')
  restore(
    @Param() params: RequestParams<typeof patientsRestore>,
    @Body() body: RequestBody<typeof patientsRestore>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientChart> {
    const access = this.#access(principal, scope);
    return this.patients.restore(
      scope,
      access,
      params.id,
      body.expectedUpdatedAt,
      request.requestId,
    );
  }

  /** Criteria 8, 34, 35 (A-03-08): both charts compared before a merge. */
  @RequirePermission('patients.merge')
  @Contract(patientsMergePreview)
  @Get(':id/merge-preview')
  mergePreview(
    @Param() params: RequestParams<typeof patientsMergePreview>,
    @Query() query: RequestQuery<typeof patientsMergePreview>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientMergePreview> {
    const access = this.#access(principal, scope);
    return this.merges.preview(scope, access, params.id, query, request.requestId);
  }

  /** Criteria 8, 20, 34, 35 (A-03-08): merges another chart into this one. */
  @RequirePermission('patients.merge')
  @Contract(patientsMerge)
  @HttpCode(200)
  @Post(':id/merge')
  merge(
    @Param() params: RequestParams<typeof patientsMerge>,
    @Body() body: RequestBody<typeof patientsMerge>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientMergeResult> {
    const access = this.#access(principal, scope);
    return this.merges.merge(scope, access, params.id, body, request.requestId);
  }

  /** The member's roles in the scope, the keys behind `allowed`, and a support grant (A-03-07). */
  #access(principal: Principal, scope: RequestScope): MemberAccess {
    return {
      roles: rolesInScope(principal, scope),
      holds: {
        manage: this.permissions.holds(principal, 'patients.manage'),
        archive: this.permissions.holds(principal, 'patients.archive'),
        merge: this.permissions.holds(principal, 'patients.merge'),
        readLog: this.permissions.holds(principal, 'patients.read_log.view'),
        requests: this.permissions.holds(principal, 'booking.requests.decide'),
      },
      grantId: principal.support?.grantId ?? null,
    };
  }
}
