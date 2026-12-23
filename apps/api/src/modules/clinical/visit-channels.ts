// The realtime token's visits and charts (the realtime module's VISIT_CHANNELS_PORT; slices A-07-02,
// A-07-09): the open ones the member may read now, by the same rule as reading one. Channels carry
// ids and versions only, so this writes no read row.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import { PermissionCheck, type Principal, type RequestScope } from '../../access/index.ts';
import type { OpenRecords, VisitChannelsPort } from '../realtime/index.ts';
import { keptRecord } from './chart-access.ts';
import { readableVisit } from './visit-access.ts';

/** What `read` answers for each id it finds, once. */
async function found(
  ids: readonly string[],
  read: (id: string) => Promise<string>,
): Promise<string[]> {
  const out = new Set<string>();
  for (const id of new Set(ids.map((v) => v.toLowerCase()))) {
    try {
      out.add(await read(id));
    } catch (err) {
      if (!(err instanceof NotFoundException)) throw err;
    }
  }
  return [...out];
}

@Injectable()
export class VisitChannels implements VisitChannelsPort {
  constructor(@Inject(PermissionCheck) private readonly permissions: PermissionCheck) {}

  async readable(
    tx: Tx,
    scope: RequestScope,
    principal: Principal,
    { visitIds, chartIds }: OpenRecords,
  ): Promise<string[]> {
    const who = { scope, principal, permissions: this.permissions };
    const visits = await found(visitIds, async (id) => (await readableVisit(tx, who, id)).row.id);
    // Without the record's own permission a chart is refused, not absent: none is asked for.
    const charts = this.permissions.holds(principal, 'clinical.notes.view')
      ? await found(chartIds, async (id) => (await keptRecord(tx, who, id)).id)
      : [];
    return [...visits, ...charts];
  }
}
