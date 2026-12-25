// «حساب المريض» in the chart, and whose account it is by an identity paper (spec A-11b criteria 10 to
// 12, 65, 66, 74; slice A-11b-04). Who may see a chart may ask whether somebody is linked; the rest
// takes `patients.app_links.manage`, and a support session learns only how many.
import { Body, Controller, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import {
  type AppLinks,
  type IdentityMatch,
  patientAppLinkAttempt,
  patientAppLinkConsent,
  patientAppLinkEnd,
  patientAppLinkStopFile,
  patientAppLinks,
  patientIdentityConfirm,
  type RequestBody,
  type RequestParams,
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
import { rolesInScope } from '../patients/index.ts';
import { AppLinksService, type LinkWho } from './app-links.service.ts';
import { IdentityChecks } from './identity-checks.service.ts';

const MANAGE = 'patients.app_links.manage';

@Controller('patients/:id/app-links')
export class AppLinksController {
  constructor(
    @Inject(AppLinksService) private readonly links: AppLinksService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal, request: RequestMeta): LinkWho {
    return {
      scope,
      roles: rolesInScope(principal, scope),
      sees: principal.support
        ? 'count'
        : this.permissions.holds(principal, MANAGE)
          ? 'card'
          : 'linked',
      requestId: request.requestId,
    };
  }

  @RequirePermission('patients.view')
  @Contract(patientAppLinks)
  @Get()
  read(
    @Param() params: RequestParams<typeof patientAppLinks>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppLinks> {
    return this.links.read(this.#who(scope, principal, request), params.id);
  }

  @RequirePermission(MANAGE)
  @Contract(patientAppLinkAttempt)
  @HttpCode(200)
  @Post()
  link(
    @Param() params: RequestParams<typeof patientAppLinkAttempt>,
    @Body() body: RequestBody<typeof patientAppLinkAttempt>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppLinks> {
    return this.links.linkAttempt(this.#who(scope, principal, request), params.id, body);
  }

  @RequirePermission(MANAGE)
  @Contract(patientAppLinkConsent)
  @HttpCode(200)
  @Post(':linkId/consent')
  consent(
    @Param() params: RequestParams<typeof patientAppLinkConsent>,
    @Body() body: RequestBody<typeof patientAppLinkConsent>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppLinks> {
    return this.links.consent(this.#who(scope, principal, request), params, body);
  }

  @RequirePermission(MANAGE)
  @Contract(patientAppLinkStopFile)
  @HttpCode(200)
  @Post(':linkId/stop-file')
  stopFile(
    @Param() params: RequestParams<typeof patientAppLinkStopFile>,
    @Body() body: RequestBody<typeof patientAppLinkStopFile>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppLinks> {
    return this.links.stopFile(this.#who(scope, principal, request), params, body);
  }

  @RequirePermission(MANAGE)
  @Contract(patientAppLinkEnd)
  @HttpCode(200)
  @Post(':linkId/end')
  end(
    @Param() params: RequestParams<typeof patientAppLinkEnd>,
    @Body() body: RequestBody<typeof patientAppLinkEnd>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<AppLinks> {
    return this.links.end(this.#who(scope, principal, request), params, body);
  }
}

@Controller('patients/identity-claims')
export class IdentityClaimsController {
  constructor(@Inject(IdentityChecks) private readonly checks: IdentityChecks) {}

  @RequirePermission('patients.phone.verify')
  @Contract(patientIdentityConfirm)
  @HttpCode(200)
  @Post(':id/confirm')
  confirm(
    @Param() params: RequestParams<typeof patientIdentityConfirm>,
    @Body() body: RequestBody<typeof patientIdentityConfirm>,
    @CurrentScope() scope: RequestScope,
    @ClientRequest() request: RequestMeta,
  ): Promise<IdentityMatch> {
    return this.checks.confirm(scope, params.id, body, request.requestId);
  }
}
