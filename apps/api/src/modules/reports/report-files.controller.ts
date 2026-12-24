// `/reports/files` (slice A-12-03; screen contract «تصدير», «ملفاتي»): `reports.export`, and in the
// service the report's own right. A support session makes and opens none: a file leaves the clinic.
import { Body, Controller, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import {
  type FileLink,
  type ReportFile,
  type ReportFileList,
  type RequestBody,
  type RequestParams,
  reportFileCreate,
  reportFileLink,
  reportFilesList,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  NotInSupportSession,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { ReportFilesService } from './report-files.service.ts';
import type { Who } from './report-scope.ts';

@Controller('reports/files')
export class ReportFilesController {
  constructor(
    @Inject(ReportFilesService) private readonly files: ReportFilesService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal): Who {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('reports.export')
  @NotInSupportSession()
  @Contract(reportFileCreate)
  @HttpCode(202)
  @Post()
  ask(
    @Body() body: RequestBody<typeof reportFileCreate>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ReportFile> {
    return this.files.ask(this.#who(scope, principal), body, request.requestId);
  }

  @RequirePermission('reports.export')
  @NotInSupportSession()
  @Contract(reportFilesList)
  @Get()
  list(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ReportFileList> {
    return this.files.list(this.#who(scope, principal));
  }

  @RequirePermission('reports.export')
  @NotInSupportSession()
  @Contract(reportFileLink)
  @HttpCode(200)
  @Post(':id/link')
  link(
    @Param() params: RequestParams<typeof reportFileLink>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<FileLink> {
    return this.files.link(this.#who(scope, principal), params.id, request.requestId);
  }
}
