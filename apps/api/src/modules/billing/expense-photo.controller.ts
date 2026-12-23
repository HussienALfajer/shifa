// The routes of an expense's photo (spec A-07 criterion 57; slice A-07-09): `billing.view` at the
// guard; the session's own cashier or an approver in its branch in the service.
import { Body, Controller, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import {
  billingExpensePhotoLink,
  billingExpensePhotoPut,
  type FileLink,
  type RequestBody,
  type RequestParams,
  type SessionMovement,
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
import { BillingExpensePhotoService } from './expense-photo.service.ts';

@Controller('billing/movements')
export class BillingExpensePhotoController {
  constructor(
    @Inject(BillingExpensePhotoService) private readonly photos: BillingExpensePhotoService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('billing.view')
  @Contract(billingExpensePhotoPut)
  @Put(':id/photo')
  put(
    @Param() params: RequestParams<typeof billingExpensePhotoPut>,
    @Body() body: RequestBody<typeof billingExpensePhotoPut>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<SessionMovement> {
    const who = { scope, principal, permissions: this.permissions };
    return this.photos.put(who, params.id, body.fileId, request.requestId);
  }

  @RequirePermission('billing.view')
  @Contract(billingExpensePhotoLink)
  @HttpCode(200)
  @Post(':id/photo/link')
  link(
    @Param() params: RequestParams<typeof billingExpensePhotoLink>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<FileLink> {
    const who = { scope, principal, permissions: this.permissions };
    return this.photos.link(who, params.id, request.requestId);
  }
}
