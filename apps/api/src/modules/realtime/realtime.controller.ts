// `GET /realtime/token` (slice A-05-05): the staff connection token for the session's current
// branch (`queue.view`, every clinic role; a support session reads the board too).
import { Controller, Get, Inject } from '@nestjs/common';
import { type RealtimeToken, realtimeToken } from '@shifa/contracts';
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
    @CurrentScope() scope: RequestScope,
    @CurrentPrincipal() principal: Principal,
  ): Promise<RealtimeToken> {
    return this.tokens.issue(scope, principal);
  }
}
