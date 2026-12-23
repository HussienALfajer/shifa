// The file routes (spec A-07 criteria 23, 24; slice A-07-08). `files.use` is every clinic role's: the
// service checks what a purpose needs, and that the upload is the caller's own. A file is served
// with the type found by its content, never by its name, and may do nothing in the page's origin.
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
  Put,
  StreamableFile,
} from '@nestjs/common';
import {
  fileContent,
  fileUploadCancel,
  fileUploadChunk,
  fileUploadCommit,
  fileUploadStart,
  fileUploadStatus,
  type RequestBody,
  type RequestParams,
  type Upload,
  type UploadedFile,
  type UploadOffset,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { StoredFiles } from './stored-files.service.ts';
import { UploadsService } from './uploads.service.ts';

@Controller('files')
export class FilesController {
  constructor(
    @Inject(UploadsService) private readonly uploads: UploadsService,
    @Inject(StoredFiles) private readonly files: StoredFiles,
  ) {}

  @RequirePermission('files.use')
  @Contract(fileUploadStart)
  @HttpCode(200)
  @Post('uploads')
  start(
    @Body() body: RequestBody<typeof fileUploadStart>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Upload> {
    return this.uploads.start(scope, principal, body);
  }

  @RequirePermission('files.use')
  @Contract(fileUploadChunk)
  @Put('uploads/:uploadId/chunks/:offset')
  chunk(
    @Param() params: RequestParams<typeof fileUploadChunk>,
    @Body() bytes: Buffer,
    @CurrentScope() scope: RequestScope,
  ): Promise<UploadOffset> {
    return this.uploads.chunk(scope, params.uploadId, params.offset, bytes);
  }

  @RequirePermission('files.use')
  @Contract(fileUploadStatus)
  @Get('uploads/:uploadId')
  status(
    @Param() params: RequestParams<typeof fileUploadStatus>,
    @CurrentScope() scope: RequestScope,
  ): Promise<Upload> {
    return this.uploads.status(scope, params.uploadId);
  }

  @RequirePermission('files.use')
  @Contract(fileUploadCommit)
  @HttpCode(200)
  @Post('uploads/:uploadId/commit')
  commit(
    @Param() params: RequestParams<typeof fileUploadCommit>,
    @CurrentScope() scope: RequestScope,
  ): Promise<UploadedFile> {
    return this.uploads.commit(scope, params.uploadId);
  }

  @RequirePermission('files.use')
  @Contract(fileUploadCancel)
  @HttpCode(204)
  @Delete('uploads/:uploadId')
  cancel(
    @Param() params: RequestParams<typeof fileUploadCancel>,
    @CurrentScope() scope: RequestScope,
  ): Promise<void> {
    return this.uploads.cancel(scope, params.uploadId);
  }

  @RequirePermission('files.use')
  @Contract(fileContent)
  @Header('content-disposition', 'inline')
  @Header('content-security-policy', "default-src 'none'; frame-ancestors 'self'")
  @Header('cross-origin-resource-policy', 'same-origin')
  @Header('referrer-policy', 'no-referrer')
  @Header('x-content-type-options', 'nosniff')
  @Get('content/:token')
  async content(
    @Param() params: RequestParams<typeof fileContent>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StreamableFile> {
    const { stream, size, mime } = await this.files.content(scope, principal, params.token);
    return new StreamableFile(stream, { type: mime, length: size });
  }
}
