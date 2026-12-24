// The staff connection token (slice A-05-05; screen contract row "Staff token"): an HS256 JWT for
// Centrifugo, 5 minutes, `sub` the member, `channels` the session's current branch's queue channel,
// those of the open visits and charts the member may read (A-07-02, A-07-09) and the member's own,
// which needs no branch (A-09-02); server-side subscription: a client cannot ask for another
// channel. Ids and times only.
// `exp` is set by the real clock (Centrifugo checks it by its own), not the injected one.
import { createHmac } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { REALTIME_RULES, type RealtimeToken } from '@shifa/contracts';
import { branch } from '@shifa/db';
import { and, eq, isNull } from 'drizzle-orm';
import {
  PermissionCheck,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { FLAGS, type FlagClient, REALTIME_STAFF_FLAG } from '../flags/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { REALTIME_CONFIG, type RealtimeConfig } from './config.ts';
import { memberChannel, queueChannel, visitChannel } from './signal.ts';
import {
  type OpenRecords,
  VISIT_CHANNELS_PORT,
  type VisitChannelsPort,
} from './visit-channels-port.ts';

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Signs `claims` as an HS256 JWT. */
export function signJwt(secret: string, claims: Record<string, unknown>): string {
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(claims)}`;
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}

@Injectable()
export class RealtimeTokenService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
    @Inject(REALTIME_CONFIG) private readonly config: RealtimeConfig | null,
    @Inject(FLAGS) private readonly flags: FlagClient,
    @Inject(VISIT_CHANNELS_PORT) private readonly visits: VisitChannelsPort,
  ) {}

  /** `open`: the open visits and charts of the asking screens (A-07-02, A-07-09). */
  async issue(
    scope: RequestScope,
    principal: Principal,
    open: OpenRecords = { visitIds: [], chartIds: [] },
  ): Promise<RealtimeToken> {
    if (!this.config) throw new ApiError(503, 'realtime_unavailable');
    const branchId = scope.branchId;
    if (branchId !== null) {
      const { here, elsewhere } = this.permissions.rolesGranting(principal, 'queue.view', branchId);
      if (here.length === 0) throw new ApiError(403, elsewhere ? 'branch_not_held' : 'forbidden');
    }
    // The kill switch (`realtime.staff`): the screens poll, as without Centrifugo.
    if (!(await this.flags.getBooleanValue(REALTIME_STAFF_FLAG, true, scope))) {
      throw new ApiError(503, 'realtime_unavailable');
    }
    const { member, records } = await this.tenants.run(scope, async (tx) => {
      const member = await memberOfUser(tx, scope.userId);
      // No branch chosen: the member's own channel alone (A-09-02), so an owner with none still
      // hears that a phone scanned the QR.
      if (branchId === null) return { member, records: [] };
      const [held] = await tx
        .select({ id: branch.id })
        .from(branch)
        .where(and(eq(branch.id, branchId), isNull(branch.archivedAt)));
      if (!held) throw new NotFoundException();
      return { member, records: await this.visits.readable(tx, scope, principal, open) };
    });
    const channels = [
      ...(branchId === null ? [] : [queueChannel(scope.tenantId, branchId)]),
      ...records.map((id) => visitChannel(scope.tenantId, id)),
      ...(member === null ? [] : [memberChannel(scope.tenantId, member)]),
    ];
    // A support session is no member and has no branch: no channel to give.
    if (channels.length === 0) throw new NotFoundException();
    const iat = Math.floor(Date.now() / 1000);
    const exp = iat + REALTIME_RULES.tokenSeconds;
    // A support session reads as the clinic's owner without a membership: its person's id.
    const token = signJwt(this.config.tokenSecret, {
      sub: member ?? scope.userId,
      iat,
      exp,
      channels,
    });
    return {
      token,
      expiresAt: new Date(exp * 1000).toISOString(),
      channels,
      url: this.config.wsPath,
    };
  }
}
