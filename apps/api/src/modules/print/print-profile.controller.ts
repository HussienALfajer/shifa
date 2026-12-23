// «طباعتي» (spec A-08 criteria 30, 31, 53; slice A-08-02), for `clinical.notes.write` (a doctor),
// about themselves alone. A picture answers 404 to everybody else, the owner and a support session
// included, so its route carries the key every member holds and the handler asks for the doctor's.
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Inject,
  NotFoundException,
  Param,
  Put,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  mePrintImage,
  mePrintImageRemove,
  mePrintProfile,
  mePrintProfileSave,
  type PrintProfile,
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
import { PrintProfileService } from './print-profile.service.ts';

@Controller('me/print-profile')
export class PrintProfileController {
  constructor(
    @Inject(PrintProfileService) private readonly profile: PrintProfileService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinical.notes.write')
  @Contract(mePrintProfile)
  @Get()
  read(@CurrentScope() scope: RequestScope): Promise<PrintProfile> {
    return this.profile.read(scope);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(mePrintProfileSave)
  @Put()
  save(
    @Body() body: RequestBody<typeof mePrintProfileSave>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<PrintProfile> {
    return this.profile.save(scope, body, request.requestId);
  }

  @RequirePermission('clinic.capabilities.view')
  @Contract(mePrintImage)
  @Header('content-security-policy', "default-src 'none'")
  @Header('cross-origin-resource-policy', 'same-origin')
  @Header('x-content-type-options', 'nosniff')
  @Get('images/:kind')
  async image(
    @Param() params: RequestParams<typeof mePrintImage>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StreamableFile> {
    if (!this.permissions.holds(principal, 'clinical.notes.write')) throw new NotFoundException();
    const { bytes, mime } = await this.profile.image(scope, params.kind);
    return new StreamableFile(bytes, { type: mime, length: bytes.length });
  }

  @RequirePermission('clinical.notes.write')
  @Contract(mePrintImageRemove)
  @Delete('images/:kind')
  removeImage(
    @Param() params: RequestParams<typeof mePrintImageRemove>,
    @Query() query: RequestQuery<typeof mePrintImageRemove>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<PrintProfile> {
    return this.profile.removeImage(scope, params.kind, query.expectVersion, request.requestId);
  }
}
