// «توثيق حسابي» (spec A-11a criteria 1 to 6; slice A-11a-02): a doctor's own papers and request, by
// the permission every doctor holds. A support session is refused: papers are the person's, and the
// owner reads the state in «الصفحة العامة» (criterion 2). No route gives a paper back.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import {
  myVerification,
  myVerificationPaperChunk,
  myVerificationPaperCommit,
  myVerificationPaperStart,
  myVerificationSubmit,
  type RequestBody,
  type RequestParams,
  type Upload,
  type UploadOffset,
  type VerificationState,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { MyVerificationService } from './my-verification.service.ts';
import { assertOwnSession } from './own-session.ts';
import { PapersService } from './papers.service.ts';

@Controller('me/verification')
export class MyVerificationController {
  constructor(
    @Inject(MyVerificationService) private readonly mine: MyVerificationService,
    @Inject(PapersService) private readonly papers: PapersService,
  ) {}

  @RequirePermission('clinical.notes.write')
  @Contract(myVerification)
  @Get()
  read(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VerificationState> {
    assertOwnSession(principal);
    return this.mine.read(scope);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(myVerificationPaperStart)
  @HttpCode(200)
  @Post('papers')
  start(
    @Body() body: RequestBody<typeof myVerificationPaperStart>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<Upload> {
    assertOwnSession(principal);
    return this.papers.start(scope, body);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(myVerificationPaperChunk)
  @Put('papers/:paperId/chunks/:offset')
  chunk(
    @Param() params: RequestParams<typeof myVerificationPaperChunk>,
    @Body() bytes: Buffer,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<UploadOffset> {
    assertOwnSession(principal);
    return this.papers.chunk(scope, params.paperId, params.offset, bytes);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(myVerificationPaperCommit)
  @HttpCode(200)
  @Post('papers/:paperId/commit')
  commit(
    @Param() params: RequestParams<typeof myVerificationPaperCommit>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VerificationState> {
    assertOwnSession(principal);
    return this.papers.commit(scope, params.paperId, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(myVerificationSubmit)
  @HttpCode(200)
  @Post('submit')
  submit(
    @Body() body: RequestBody<typeof myVerificationSubmit>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<VerificationState> {
    assertOwnSession(principal);
    return this.mine.submit(scope, body, request.requestId);
  }
}
