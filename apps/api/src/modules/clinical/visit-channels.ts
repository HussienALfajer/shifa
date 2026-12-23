// The realtime token's visits (the realtime module's VISIT_CHANNELS_PORT; slice A-07-02): the open
// visits the member may read now, by the same rule as reading one. Channels carry ids and versions
// only, so this writes no read row.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import { PermissionCheck, type Principal, type RequestScope } from '../../access/index.ts';
import type { VisitChannelsPort } from '../realtime/index.ts';
import { readableVisit } from './visit-access.ts';

@Injectable()
export class VisitChannels implements VisitChannelsPort {
  constructor(@Inject(PermissionCheck) private readonly permissions: PermissionCheck) {}

  async readable(
    tx: Tx,
    scope: RequestScope,
    principal: Principal,
    visitIds: readonly string[],
  ): Promise<string[]> {
    const who = { scope, principal, permissions: this.permissions };
    const out: string[] = [];
    for (const id of new Set(visitIds.map((v) => v.toLowerCase()))) {
      try {
        out.push((await readableVisit(tx, who, id)).row.id);
      } catch (err) {
        if (!(err instanceof NotFoundException)) throw err;
      }
    }
    return out;
  }
}
