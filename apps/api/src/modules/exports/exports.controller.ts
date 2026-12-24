// `/clinic/exports` (slice A-12-04; screen contract «تصدير بيانات العيادة»): an owner's alone, never in
// a support session, and the only routes the owner of a suspended clinic reaches (OD-274).
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  StreamableFile,
} from '@nestjs/common';
import {
  type ClinicExportNotices,
  type ClinicExportPage,
  clinicExportDelete,
  clinicExportNoticeDismiss,
  clinicExportNotices,
  clinicExportPage,
  clinicExportPartContent,
  clinicExportPartLink,
  clinicExportRestart,
  clinicExportStart,
  clinicExportStatus,
  type ExportJob,
  type FileLink,
  type RequestBody,
  type RequestParams,
  ZIP_PART_TYPE,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  NotInSupportSession,
  OpenWhenSuspended,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { ExportsService } from './exports.service.ts';

@Controller('clinic/exports')
export class ExportsController {
  constructor(@Inject(ExportsService) private readonly exports: ExportsService) {}

  @RequirePermission('clinic.export')
  @NotInSupportSession()
  @OpenWhenSuspended()
  @Contract(clinicExportPage)
  @Get()
  page(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClinicExportPage> {
    return this.exports.page({ scope, principal });
  }

  @RequirePermission('clinic.export')
  @NotInSupportSession()
  @OpenWhenSuspended()
  @Contract(clinicExportStart)
  @HttpCode(202)
  @Post()
  start(
    @Body() body: RequestBody<typeof clinicExportStart>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ExportJob> {
    return this.exports.start({ scope, principal }, body, request);
  }

  @RequirePermission('clinic.export')
  @NotInSupportSession()
  @OpenWhenSuspended()
  @Contract(clinicExportNotices)
  @Get('notices')
  notices(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClinicExportNotices> {
    return this.exports.notices({ scope, principal });
  }

  /** The bytes themselves: saved as a file, whatever the browser would make of them. */
  @RequirePermission('clinic.export')
  @NotInSupportSession()
  @OpenWhenSuspended()
  @Contract(clinicExportPartContent)
  @Header('accept-ranges', 'bytes')
  @Header('content-security-policy', "default-src 'none'; sandbox")
  @Header('cross-origin-resource-policy', 'same-origin')
  @Header('referrer-policy', 'no-referrer')
  @Header('x-content-type-options', 'nosniff')
  @Get('content/:token')
  async content(
    @Param() { token }: RequestParams<typeof clinicExportPartContent>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<StreamableFile> {
    const part = await this.exports.content({ scope, principal }, token, request);
    const { stream, name, sha256, size, range } = part;
    request.setDownloadName(name);
    request.setEtag(sha256);
    if (range) request.setContentRange(range.from, range.to, size);
    const length = range ? range.to - range.from + 1 : size;
    return new StreamableFile(stream, { type: ZIP_PART_TYPE, length });
  }

  @RequirePermission('clinic.export')
  @NotInSupportSession()
  @OpenWhenSuspended()
  @Contract(clinicExportStatus)
  @Get(':id')
  status(
    @Param() { id }: RequestParams<typeof clinicExportStatus>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ExportJob> {
    return this.exports.status({ scope, principal }, id);
  }

  @RequirePermission('clinic.export')
  @NotInSupportSession()
  @OpenWhenSuspended()
  @Contract(clinicExportNoticeDismiss)
  @HttpCode(204)
  @Post(':id/notice/dismiss')
  dismiss(
    @Param() { id }: RequestParams<typeof clinicExportNoticeDismiss>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    return this.exports.dismiss({ scope, principal }, id);
  }

  @RequirePermission('clinic.export')
  @NotInSupportSession()
  @OpenWhenSuspended()
  @Contract(clinicExportRestart)
  @HttpCode(202)
  @Post(':id/restart')
  restart(
    @Param() { id }: RequestParams<typeof clinicExportRestart>,
    @Body() { archivePassword }: RequestBody<typeof clinicExportRestart>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ExportJob> {
    return this.exports.restart({ scope, principal }, id, archivePassword, request);
  }

  @RequirePermission('clinic.export')
  @NotInSupportSession()
  @OpenWhenSuspended()
  @Contract(clinicExportPartLink)
  @HttpCode(200)
  @Post(':id/parts/:n/link')
  link(
    @Param() { id, n }: RequestParams<typeof clinicExportPartLink>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<FileLink> {
    return this.exports.link({ scope, principal }, id, n, request);
  }

  @RequirePermission('clinic.export')
  @NotInSupportSession()
  @OpenWhenSuspended()
  @Contract(clinicExportDelete)
  @Delete(':id')
  remove(
    @Param() { id }: RequestParams<typeof clinicExportDelete>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ExportJob> {
    return this.exports.remove({ scope, principal }, id, request);
  }
}
