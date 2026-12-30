// `GET /scheduling/needs-moving` and its count (spec A-04 criteria 16, 36; slice A-04-05 part 2;
// screen contract rows of `A04NeedsMoving`). Access: `appointments.manage` in the branch (403
// `branch_not_held` elsewhere); a doctor sees only their own. The list answers the branch's zone
// and phone, the counts by cause and by doctor before the filters, and the items nearest first,
// each with the chart's phone (the row's call and WhatsApp) and `nearest`, the first free time
// with the same doctor and type (computed for the first `nearestMax` items; null after them).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  NEEDS_MOVING_RULES,
  type NeedsMoving,
  type NeedsMovingCause,
  type NeedsMovingCount,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import {
  type PermissionCheck,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { chartPhones, chartVisibility } from '../patients/index.ts';
import { appointmentBranch, bookingBranch, memberOfUser } from '../scheduling/index.ts';
import { cardsOf } from './appointment-store.ts';
import { bookingReach, rolesIn } from './booking-access.ts';
import { FreeTimeService } from './free-time.service.ts';
import { namesByMember } from './lifecycle-store.ts';
import { type MovingEntry, MovingService } from './moving.service.ts';

export interface NeedsMovingRequest {
  branchId: string;
  cause?: NeedsMovingCause | undefined;
  doctorId?: string | undefined;
}

interface Who {
  scope: RequestScope;
  permissions: PermissionCheck;
  principal: Principal;
}

@Injectable()
export class NeedsMovingService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(MovingService) private readonly moving: MovingService,
    @Inject(FreeTimeService) private readonly free: FreeTimeService,
  ) {}

  /**
   * The entries the member may see in the branch, nearest first (what the list and its count hold;
   * A-13-02: the home page's too). A member "my patients only" limits (a doctor not
   * an owner, whatever other roles) sees their own, as a doctor does (security review M1).
   */
  async entriesIn(tx: Tx, who: Who, branchId: string): Promise<MovingEntry[]> {
    const reach = bookingReach(who.permissions, who.principal, branchId);
    if (!(await bookingBranch(tx, branchId))) throw new NotFoundException();
    const charts = await chartVisibility(tx, who.scope, rolesIn(who.principal, branchId));
    const ownOnly = reach === 'own' || charts.limited;
    const own = ownOnly ? await memberOfUser(tx, who.scope.userId) : null;
    if (ownOnly && own === null) return [];
    return this.moving.listed(tx, { branchId, memberId: own });
  }

  count(who: Who, branchId: string): Promise<NeedsMovingCount> {
    return this.tenants.run(who.scope, async (tx) => ({
      count: (await this.entriesIn(tx, who, branchId)).length,
    }));
  }

  list(who: Who, query: NeedsMovingRequest): Promise<NeedsMoving> {
    return this.tenants.run(who.scope, async (tx) => {
      const all = await this.entriesIn(tx, who, query.branchId);
      const branch = await appointmentBranch(tx, query.branchId);
      const shown = all.filter(
        (e) =>
          (query.cause === undefined || e.cause.cause === query.cause) &&
          (query.doctorId === undefined || e.row.memberId === query.doctorId),
      );
      const cards = await cardsOf(
        tx,
        shown.map((e) => e.row),
      );
      // A chart the member may not see is not named; a support session gets no phones (review L2).
      const charts = await chartVisibility(tx, who.scope, rolesIn(who.principal, query.branchId));
      const visible = await charts.visible(shown.map((e) => e.row.patientId));
      const phones =
        who.principal.support === undefined
          ? await chartPhones(
              tx,
              shown.map((e) => e.row.patientId).filter((id) => visible.has(id)),
            )
          : new Map<string, string>();
      const items = [];
      for (const [i, entry] of shown.entries()) {
        const card = cards[i];
        if (!card) continue;
        const nearest =
          i < NEEDS_MOVING_RULES.nearestMax && !entry.past
            ? await this.free.nearest(tx, {
                doctorId: entry.row.memberId,
                branchId: entry.row.branchId,
                typeId: entry.row.typeId,
                zone: entry.zone,
                queue: entry.row.queueNumber !== null,
                minutes: entry.row.durationMinutes,
              })
            : null;
        items.push({
          ...card,
          patient: {
            ...card.patient,
            displayName: visible.has(entry.row.patientId) ? card.patient.displayName : '',
            // A-05-02 (security review L3): a hidden chart's no-show history stays hidden too.
            noShowCount: visible.has(entry.row.patientId) ? card.patient.noShowCount : 0,
            contactPhone: phones.get(entry.row.patientId) ?? '',
          },
          cause: entry.cause.cause,
          causeDetail: entry.cause.detail,
          causeAt: entry.cause.at.toISOString(),
          past: entry.past,
          nearest: nearest ? { start: nearest.start.toISOString(), roomId: nearest.roomId } : null,
        });
      }
      return {
        timeZone: branch?.timeZone ?? 'UTC',
        clinicPhone: branch?.phone ?? null,
        counts: await this.#counts(tx, all),
        items,
      };
    });
  }

  async #counts(tx: Tx, all: readonly MovingEntry[]): Promise<NeedsMoving['counts']> {
    const byCause = new Map<NeedsMovingCause, number>();
    const byDoctor = new Map<string, number>();
    for (const e of all) {
      byCause.set(e.cause.cause, (byCause.get(e.cause.cause) ?? 0) + 1);
      byDoctor.set(e.row.memberId, (byDoctor.get(e.row.memberId) ?? 0) + 1);
    }
    const names = await namesByMember(tx, [...byDoctor.keys()]);
    return {
      total: all.length,
      byCause: [...byCause].map(([cause, count]) => ({ cause, count })),
      byDoctor: [...byDoctor].map(([memberId, count]) => ({
        memberId,
        name: names.get(memberId) ?? '',
        count,
      })),
    };
  }
}
