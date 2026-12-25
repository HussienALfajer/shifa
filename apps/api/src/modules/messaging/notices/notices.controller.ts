// The bell (slice A-09-04): every member of a clinic has one; which notices it holds is decided by
// what each may act on, when it is read.
import { Body, Controller, Get, HttpCode, Inject, Post, Query } from '@nestjs/common';
import {
  meNotices,
  meNoticesCount,
  meNoticesRead,
  type NoticeCount,
  type NoticeList,
  type RequestBody,
  type RequestQuery,
} from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  PermissionCheck,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../../access/index.ts';
import { Contract } from '../../../platform/contract/index.ts';
import { NoticesService } from './notices.service.ts';

@Controller('me/notices')
export class NoticesController {
  constructor(
    @Inject(NoticesService) private readonly notices: NoticesService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  #who(scope: RequestScope, principal: Principal) {
    return { scope, principal, permissions: this.permissions };
  }

  // Every role of a clinic holds this key.
  @RequirePermission('clinic.capabilities.view')
  @Contract(meNoticesCount)
  @Get('count')
  count(
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<NoticeCount> {
    return this.notices.count(this.#who(scope, principal));
  }

  @RequirePermission('clinic.capabilities.view')
  @Contract(meNotices)
  @Get()
  list(
    @Query() query: RequestQuery<typeof meNotices>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<NoticeList> {
    return this.notices.list(this.#who(scope, principal), query.cursor);
  }

  @RequirePermission('clinic.capabilities.view')
  @Contract(meNoticesRead)
  @HttpCode(200)
  @Post('read')
  read(
    @Body() body: RequestBody<typeof meNoticesRead>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<NoticeCount> {
    return this.notices.read(this.#who(scope, principal), body);
  }
}
