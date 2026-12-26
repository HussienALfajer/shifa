// `GET /home` (slice A-13-02; screen contract "Home"): open to every member of the clinic; the service
// admits each block and item by its own key in each branch.
import { Controller, Get, Inject, Query } from '@nestjs/common';
import { type Home, homeRead, type RequestQuery } from '@shifa/contracts';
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
import { HomeService } from './home.service.ts';

@Controller('home')
export class HomeController {
  constructor(
    @Inject(HomeService) private readonly homes: HomeService,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
  ) {}

  @RequirePermission('clinic.capabilities.view')
  @Contract(homeRead)
  @Get()
  read(
    @Query() query: RequestQuery<typeof homeRead>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
    @ClientRequest() request: RequestMeta,
  ): Promise<Home> {
    const who = { scope, principal, permissions: this.permissions };
    return this.homes.read(who, query.branchId, request.requestId);
  }
}
