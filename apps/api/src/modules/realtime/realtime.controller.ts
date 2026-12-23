// `GET /realtime/token` (slice A-05-05): the staff connection token for the session's current
// branch (`queue.view`, every clinic role; a support session reads the board too) and, from
// A-07-02, for the open visits (A-07-09: and charts) it names that the member may read.
import { Controller, Get, Inject, Query } from '@nestjs/common';
import { type RealtimeToken, type RequestQuery, realtimeToken } from '@shifa/contracts';
import {
  CurrentPrincipal,
  CurrentScope,
  type Principal,
  type RequestScope,
  RequirePermission,
} from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { RealtimeTokenService } from './token.ts';

@Controller('realtime')
export class RealtimeController {
  constructor(@Inject(RealtimeTokenService) private readonly tokens: RealtimeTokenService) {}

  @RequirePermission('queue.view')
  @Contract(realtimeToken)
  @Get('token')
  token(
    @Query() query: RequestQuery<typeof realtimeToken>,
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<RealtimeToken> {
    return this.tokens.issue(scope, principal, {
      visitIds: query.visitIds?.split(',') ?? [],
      chartIds: query.chartIds?.split(',') ?? [],
    });
  }
}
