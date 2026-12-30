// Consents to treatment (spec B-02c, Permissions; slice B-02-09). Reading is of who reads the chart;
// writing also needs the clinic's `pack.dental`, and which member does what with one is decided in the
// service (consent-access.ts). `ConsentPageController` is the page a patient reads and signs: open
// while the session is with one, and with nothing in its address.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import {
  type Consent,
  type ConsentKindTexts,
  type ConsentPage,
  type ConsentPrint,
  type ConsentSigned,
  type ConsentTexts as ConsentTextsView,
  consentCancel,
  consentGet,
  consentHandOver,
  consentOnPaper,
  consentPage,
  consentPageLeave,
  consentPageReturn,
  consentPageSign,
  consentPrint,
  consentRefuse,
  consentStart,
  consentTextArchive,
  consentTextSave,
  consentTexts,
  consentWithdraw,
  type DeviceReturned,
  type PatientConsents,
  patientConsents,
  type RequestBody,
  type RequestParams,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  NotInSupportSession,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequireAnyPermission,
  RequireEntitlement,
  RequirePermission,
  SignedIn,
  WhileWithPatient,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { DENTAL_PACK } from '../clinical/index.ts';
import { ConsentPageService } from './consent-page.service.ts';
import { ConsentReads } from './consent-reads.ts';
import { ConsentSigning } from './consent-signing.service.ts';
import { ConsentTexts } from './consent-texts.ts';
import { ConsentsService } from './consents.service.ts';

@Controller('clinical')
export class ConsentsController {
  constructor(
    @Inject(ConsentReads) private readonly reads: ConsentReads,
    @Inject(ConsentsService) private readonly consents: ConsentsService,
    @Inject(ConsentSigning) private readonly signing: ConsentSigning,
    @Inject(ConsentTexts) private readonly texts: ConsentTexts,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal) {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('clinical.notes.view')
  @Contract(patientConsents)
  @Get('patients/:id/consents')
  patient(
    @Param() params: RequestParams<typeof patientConsents>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<PatientConsents> {
    return this.reads.patient(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(consentStart)
  @HttpCode(200)
  @Post('patients/:id/consents')
  start(
    @Param() params: RequestParams<typeof consentStart>,
    @Body() body: RequestBody<typeof consentStart>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Consent> {
    return this.consents.start(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @Contract(consentGet)
  @Get('consents/:id')
  one(
    @Param() params: RequestParams<typeof consentGet>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Consent> {
    return this.reads.one(this.#who(scope, principal), params.id, request.requestId);
  }

  // The dentist's assistant too: which of them, and on what, is the service's.
  @RequirePermission('clinical.notes.view')
  @NotInSupportSession()
  @RequireEntitlement(DENTAL_PACK)
  @Contract(consentHandOver)
  @HttpCode(204)
  @Post('consents/:id/hand-over')
  handOver(
    @Param() params: RequestParams<typeof consentHandOver>,
    @Body() body: RequestBody<typeof consentHandOver>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<void> {
    return this.consents.handOver(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @NotInSupportSession()
  @RequireEntitlement(DENTAL_PACK)
  @Contract(consentPrint)
  @HttpCode(200)
  @Post('consents/:id/print')
  print(
    @Param() params: RequestParams<typeof consentPrint>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ConsentPrint> {
    return this.reads.print(this.#who(scope, principal), params.id, request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @NotInSupportSession()
  @RequireEntitlement(DENTAL_PACK)
  @Contract(consentOnPaper)
  @HttpCode(200)
  @Post('consents/:id/paper')
  onPaper(
    @Param() params: RequestParams<typeof consentOnPaper>,
    @Body() body: RequestBody<typeof consentOnPaper>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Consent> {
    return this.signing.onPaper(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(consentRefuse)
  @HttpCode(200)
  @Post('consents/:id/refuse')
  refuse(
    @Param() params: RequestParams<typeof consentRefuse>,
    @Body() body: RequestBody<typeof consentRefuse>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Consent> {
    return this.signing.refuse(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(consentWithdraw)
  @HttpCode(200)
  @Post('consents/:id/withdraw')
  withdraw(
    @Param() params: RequestParams<typeof consentWithdraw>,
    @Body() body: RequestBody<typeof consentWithdraw>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Consent> {
    return this.consents.withdraw(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequirePermission('clinical.notes.write')
  @RequireEntitlement(DENTAL_PACK)
  @Contract(consentCancel)
  @HttpCode(200)
  @Post('consents/:id/cancel')
  cancel(
    @Param() params: RequestParams<typeof consentCancel>,
    @Body() body: RequestBody<typeof consentCancel>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Consent> {
    return this.consents.cancel(this.#who(scope, principal), params.id, body, request.requestId);
  }

  @RequireAnyPermission('clinical.setup.manage', 'clinical.notes.view')
  @Contract(consentTexts)
  @Get('consent-texts')
  textsOfClinic(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ConsentTextsView> {
    return this.texts.read(this.#who(scope, principal));
  }

  // By the owner or a dentist: the service also asks for the clinic's pack.
  @RequireAnyPermission('clinical.setup.manage', 'clinical.notes.write')
  @Contract(consentTextSave)
  @Put('consent-texts/:kind')
  saveText(
    @Param() params: RequestParams<typeof consentTextSave>,
    @Body() body: RequestBody<typeof consentTextSave>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ConsentKindTexts> {
    return this.texts.save(this.#who(scope, principal), params.kind, body, request.requestId);
  }

  @RequireAnyPermission('clinical.setup.manage', 'clinical.notes.write')
  @Contract(consentTextArchive)
  @HttpCode(200)
  @Post('consent-texts/:kind/archive')
  archiveText(
    @Param() params: RequestParams<typeof consentTextArchive>,
    @Body() body: RequestBody<typeof consentTextArchive>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ConsentKindTexts> {
    return this.texts.archive(this.#who(scope, principal), params.kind, body, request.requestId);
  }
}

@Controller('consent-page')
export class ConsentPageController {
  constructor(
    @Inject(ConsentPageService) private readonly pages: ConsentPageService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal) {
    return { scope, principal, permissions: this.permissions };
  }

  @RequirePermission('clinical.notes.view')
  @WhileWithPatient()
  @Contract(consentPage)
  @Get()
  page(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ConsentPage> {
    return this.pages.page(this.#who(scope, principal), request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @WhileWithPatient()
  @Contract(consentPageSign)
  @HttpCode(200)
  @Post('sign')
  sign(
    @Body() body: RequestBody<typeof consentPageSign>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<ConsentSigned> {
    return this.pages.sign(this.#who(scope, principal), body, request.requestId);
  }

  @RequirePermission('clinical.notes.view')
  @WhileWithPatient()
  @Contract(consentPageLeave)
  @HttpCode(204)
  @Post('leave')
  leave(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<void> {
    return this.pages.leave(this.#who(scope, principal));
  }

  // Of the session alone, whatever became of the clinic or the member's rights: else the device stays
  // with nobody.
  @SignedIn()
  @WhileWithPatient()
  @Contract(consentPageReturn)
  @HttpCode(200)
  @Post('return')
  takeBack(
    @Body() body: RequestBody<typeof consentPageReturn>,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<DeviceReturned> {
    return this.pages.takeBack(principal, body.password, request);
  }
}
