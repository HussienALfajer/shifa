// «الحجز عبر الإنترنت» (spec A-11a criteria 14, 45, 46, 56, 64; the screen contract's rows of
// `A11Online`; slice A-11a-02): what each doctor's schedule in a branch offers online. An owner or a
// receptionist sets every doctor's of the branches they work in; a doctor their own, and another's
// answers 404. A change holds for new bookings only: nothing booked is touched here.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  OnlineCount,
  OnlineRule,
  OnlineRuleList,
  OnlineType,
  SaveOnlineRuleRequest,
  SetBringRequest,
} from '@shifa/contracts';
import { auditEvent, onlineRule, type Tx } from '@shifa/db';
import {
  PermissionCheck,
  type Principal,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { assertCalendar, type BookingReach } from '../appointments/index.ts';
import {
  bookingBranch,
  type DoctorWeek,
  memberOfUser,
  type OfferedType,
  saveBring,
  scheduleById,
} from '../scheduling/index.ts';
import { PublishedCopies } from './copies.service.ts';
import { type ClinicFacts, clinicFacts, type DoctorFacts } from './facts.ts';
import { listingOf } from './listing.ts';
import { ruleOf, rulesOf } from './rule-store.ts';

const KEY = 'booking.online.manage';
const FIELDS = [
  'on',
  'typeIds',
  'daysAhead',
  'noticeHours',
  'maxPerShift',
  'deadlineHours',
  'approval',
] as const;

const typeView = (t: OfferedType): OnlineType => ({
  id: t.id,
  name: t.name,
  minutes: t.durationMinutes,
  bring: t.bring,
  version: t.bringVersion,
});

function ruleView(
  facts: ClinicFacts,
  doctor: DoctorFacts,
  week: DoctorWeek,
  branch: { id: string; name: string },
): OnlineRule {
  const offered = facts.offered(doctor.memberId);
  const modes = new Set(week.shifts.map((s) => s.mode));
  return {
    scheduleId: week.scheduleId,
    doctor: { memberId: doctor.memberId, name: doctor.name },
    branch,
    modes: [
      ...(modes.has('slot') ? (['slots'] as const) : []),
      ...(modes.has('queue') ? (['queue'] as const) : []),
    ],
    ...(facts.rules.get(week.scheduleId) ?? ruleOf(undefined, offered)),
    listing: listingOf(facts, doctor),
    types: offered.map(typeView),
  };
}

@Injectable()
export class OnlineRulesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(PermissionCheck) private readonly permissions: PermissionCheck,
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Whose rules the member sets in the branch, or their 403. */
  #reach(principal: Principal, branchId: string): BookingReach {
    const { here, elsewhere } = this.permissions.rolesGranting(principal, KEY, branchId);
    if (here.length === 0) throw new ApiError(403, elsewhere ? 'branch_not_held' : 'forbidden');
    return here.every((role) => role === 'doctor') ? 'own' : 'all';
  }

  async list(scope: RequestScope, principal: Principal, branchId: string): Promise<OnlineRuleList> {
    const reach = this.#reach(principal, branchId);
    const entitled = await this.copies.entitled(scope);
    return this.tenants.run(scope, async (tx) => {
      if (!(await bookingBranch(tx, branchId))) throw new NotFoundException();
      const me = reach === 'own' ? await memberOfUser(tx, scope.userId) : null;
      const facts = await clinicFacts(tx, this.clock.now(), entitled);
      return {
        items: rulesIn(facts, branchId).filter((r) => reach === 'all' || r.doctor.memberId === me),
      };
    });
  }

  async save(
    scope: RequestScope,
    principal: Principal,
    scheduleId: string,
    { commandId, expectVersion, ...fields }: SaveOnlineRuleRequest,
    requestId: string,
  ): Promise<OnlineRule> {
    const entitled = await this.copies.entitled(scope);
    const saved = await this.tenants.run(scope, async (tx) => {
      const { branchId } = await this.#schedule(tx, scope, principal, scheduleId, true);
      const now = this.clock.now();
      const facts = await clinicFacts(tx, now, entitled);
      const view = (from: ClinicFacts) => {
        const found = rulesIn(from, branchId).find((r) => r.scheduleId === scheduleId);
        if (!found) throw new NotFoundException();
        return found;
      };
      const before = view(facts);
      const held = (await rulesOf(tx, [scheduleId])).get(scheduleId);
      if (held?.lastCommandId === commandId) return before;
      if (before.version !== expectVersion) throw new ApiError(409, 'stale');
      const typeIds = [...new Set(fields.typeIds)];
      if (typeIds.some((id) => !before.types.some((t) => t.id === id))) {
        throw new RequestValidationError([
          { path: 'body.typeIds', code: 'custom', reason: 'not_offered' },
        ]);
      }
      const { on, ...rest } = { ...fields, typeIds };
      const set = {
        ...rest,
        enabled: on,
        version: expectVersion + 1,
        lastCommandId: commandId,
        updatedBy: scope.userId,
        updatedAt: now,
      };
      await tx
        .insert(onlineRule)
        .values({ tenantId: scope.tenantId, scheduleId, ...set })
        .onConflictDoUpdate({ target: [onlineRule.tenantId, onlineRule.scheduleId], set });
      const after = { ...fields, typeIds };
      await tx.insert(auditEvent).values({
        tenantId: scope.tenantId,
        actorId: scope.userId,
        targetId: scheduleId,
        event: 'booking.online_rules_changed',
        requestId,
        data: {
          version: set.version,
          on,
          fields: FIELDS.filter((k) => JSON.stringify(after[k]) !== JSON.stringify(before[k])),
        },
      });
      return view(await clinicFacts(tx, now, entitled));
    });
    await this.copies.refresh(scope.tenantId);
    return saved;
  }

  /** What stays when it is switched off (criterion 45): nothing until booking comes (A-11a-04). */
  count(scope: RequestScope, principal: Principal, scheduleId: string): Promise<OnlineCount> {
    return this.tenants.run(scope, async (tx) => {
      await this.#schedule(tx, scope, principal, scheduleId);
      return { booked: 0, requests: 0 };
    });
  }

  /** One text for every doctor who offers the type, so a doctor alone does not write it. */
  async bring(
    scope: RequestScope,
    principal: Principal,
    typeId: string,
    { bring, ...command }: SetBringRequest,
    requestId: string,
  ): Promise<OnlineType> {
    const roles = this.permissions.rolesGrantingInClinic(principal, KEY);
    if (roles.every((role) => role === 'doctor')) throw new ApiError(403, 'forbidden');
    const text = { ...command, bring: bring?.trim() ?? null };
    return this.tenants.run(scope, async (tx) => {
      const saved = await saveBring(tx, scope, typeId, text, requestId);
      if (saved === null) throw new NotFoundException();
      if (saved === 'stale') throw new ApiError(409, 'stale');
      return typeView(saved);
    });
  }

  /** The schedule, once the member may set its rules; `lock`: one save of it at a time. */
  async #schedule(
    tx: Tx,
    scope: RequestScope,
    principal: Principal,
    scheduleId: string,
    lock = false,
  ): Promise<{ memberId: string; branchId: string }> {
    const found = await scheduleById(tx, scheduleId, lock);
    if (!found) throw new NotFoundException();
    const reach = this.#reach(principal, found.branchId);
    await assertCalendar(tx, reach, scope.userId, found.memberId);
    return found;
  }
}

/** The branch's rules by the doctors' names. */
function rulesIn(facts: ClinicFacts, branchId: string): OnlineRule[] {
  const branch = facts.branches.find((b) => b.id === branchId);
  if (!branch) return [];
  const collator = new Intl.Collator('ar');
  return facts.doctors
    .flatMap((d) =>
      d.weeks
        .filter((w) => w.branchId === branchId)
        .map((w) => ruleView(facts, d, w, { id: branch.id, name: branch.name })),
    )
    .sort((a, b) => collator.compare(a.doctor.name, b.doctor.name));
}
