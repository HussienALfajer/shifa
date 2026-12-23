// The attachment routes (spec A-07 criteria 22–25, 53, 54; slice A-07-09; the screen contract's
// «إرفاق ملف» and gallery rows). Attaching is `clinical.attachments.upload`'s, opening a file
// `clinical.notes.view`'s. The list and the changes serve who holds either, which no single key
// says: the guard asks for `files.use` (every clinic role) and the service for the rest
// (attachment-views.ts). A thumbnail is served as the file itself is (files.controller.ts).
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  type AttachContext,
  type AttachmentList,
  type AttachmentSummary,
  clinicalAttach,
  clinicalAttachContext,
  clinicalAttachmentChange,
  clinicalAttachmentHide,
  clinicalAttachmentLink,
  clinicalAttachmentRestore,
  clinicalAttachments,
  clinicalAttachmentThumbnail,
  type FileLink,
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
import { AttachmentsService } from './attachments.service.ts';
import type { ClinicalWho } from './visit-access.ts';

@Controller('clinical')
export class AttachmentsController {
  constructor(
    @Inject(AttachmentsService) private readonly attachments: AttachmentsService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal): ClinicalWho {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('clinical.attachments.upload')
  @Contract(clinicalAttachContext)
  @Get('patients/:id/attach-context')
  context(
    @Param() params: RequestParams<typeof clinicalAttachContext>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AttachContext> {
    return this.attachments.context(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('clinical.attachments.upload')
  @Contract(clinicalAttach)
  @HttpCode(200)
  @Post('patients/:id/attachments')
  attach(
    @Param() params: RequestParams<typeof clinicalAttach>,
    @Body() body: RequestBody<typeof clinicalAttach>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AttachmentSummary> {
    const who = this.#who(scope, principal);
    return this.attachments.attach(who, params.id, body, request.requestId);
  }

  @RequirePermission('files.use')
  @Contract(clinicalAttachments)
  @Get('patients/:id/attachments')
  list(
    @Param() params: RequestParams<typeof clinicalAttachments>,
    @Query() query: RequestQuery<typeof clinicalAttachments>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AttachmentList> {
    return this.attachments.list(this.#who(scope, principal), params.id, query, request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @Contract(clinicalAttachmentThumbnail)
  @Header('content-security-policy', "default-src 'none'")
  @Header('cross-origin-resource-policy', 'same-origin')
  @Header('x-content-type-options', 'nosniff')
  @Get('attachments/:id/thumbnail')
  async thumbnail(
    @Param() params: RequestParams<typeof clinicalAttachmentThumbnail>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StreamableFile> {
    const who = this.#who(scope, principal);
    const { bytes, mime } = await this.attachments.thumbnail(who, params.id);
    return new StreamableFile(bytes, { type: mime, length: bytes.length });
  }

  @RequirePermission('clinical.notes.view')
  @Contract(clinicalAttachmentLink)
  @HttpCode(200)
  @Post('attachments/:id/link')
  link(
    @Param() params: RequestParams<typeof clinicalAttachmentLink>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<FileLink> {
    return this.attachments.link(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('files.use')
  @Contract(clinicalAttachmentChange)
  @Patch('attachments/:id')
  change(
    @Param() params: RequestParams<typeof clinicalAttachmentChange>,
    @Body() body: RequestBody<typeof clinicalAttachmentChange>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AttachmentSummary> {
    const who = this.#who(scope, principal);
    return this.attachments.change(who, params.id, body, request.requestId);
  }

  @RequirePermission('files.use')
  @Contract(clinicalAttachmentHide)
  @HttpCode(200)
  @Post('attachments/:id/hide')
  hide(
    @Param() params: RequestParams<typeof clinicalAttachmentHide>,
    @Body() body: RequestBody<typeof clinicalAttachmentHide>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AttachmentSummary> {
    return this.attachments.hide(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('files.use')
  @Contract(clinicalAttachmentRestore)
  @HttpCode(200)
  @Post('attachments/:id/restore')
  restore(
    @Param() params: RequestParams<typeof clinicalAttachmentRestore>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AttachmentSummary> {
    return this.attachments.restore(this.#who(scope, principal), params.id, request.requestId);
  }
}
