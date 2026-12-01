// `POST /branches/:id/time-zone-preview` (spec A-04 criterion 22, gaps 36, 37; slice A-04-05 part
// 2): before the owner changes a branch's zone, whether the offset differs (now or on any day of
// the coming year), the branch's future bookings (shown at another hour when it does) and those
// that would fall outside the hours (instants kept, weekly hours wall-clock: the needs-moving
// check run in the proposed zone, less what already needs moving). Computes, stores nothing.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { TimeZonePreview } from '@shifa/contracts';
import { branch } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { added, BOOKINGS_PORT, type BookingsPort, offsetMinutes } from '../scheduling/index.ts';

const DAY = 24 * 60 * 60_000;

@Injectable()
export class ZonePreviewService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(BOOKINGS_PORT) private readonly bookings: BookingsPort,
  ) {}

  preview(scope: RequestScope, id: string, timeZone: string): Promise<TimeZonePreview> {
    return this.tenants.run(scope, async (tx) => {
      const [row] = await tx.select().from(branch).where(eq(branch.id, id));
      if (!row) throw new NotFoundException();
      const now = this.clock.now().getTime();
      let offsetDiffers = false;
      for (let day = 0; day <= 366 && !offsetDiffers; day += 1) {
        const at = new Date(now + day * DAY);
        offsetDiffers = offsetMinutes(at, row.timeZone) !== offsetMinutes(at, timeZone);
      }
      const scopeHere = { branchId: id, memberId: null };
      const before = await this.bookings.needsMoving(tx, scopeHere);
      const after = await this.bookings.needsMoving(tx, { ...scopeHere, zone: timeZone });
      return {
        offsetDiffers,
        futureCount: await this.bookings.futureInBranch(tx, id),
        outsideHoursCount: added(before, after).length,
      };
    });
  }
}
