// «الإعدادات السريرية» (spec A-07 criteria 9, 21, 56; slice A-07-03; the screen contract's rows):
// `clinical.setup.manage` (the owner; a support session reads). One set for the clinic. A save
// names the version it was decided on (409 `stale`); the clinic's saves run one at a time (the
// setup row is locked). What changes writes one audit row per range or setting, which is the change
// log the screen shows; the clinic's setup holds no patient's data. Readings already taken keep
// their marks: they are stored with them (gap 25).
import { Inject, Injectable } from '@nestjs/common';
import {
  canonicalVital,
  isClassified,
  RANGED_VITALS,
  tenths,
  VITAL_BANDS,
  VITAL_RULES,
  type VitalRange,
  vitalProblem,
} from '@shifa/clinical-templates';
import {
  type AcceptPlatformRangesRequest,
  CLINICAL_SETTING_RULES,
  type ClinicalRangeInput,
  type ClinicalSettings,
  type ClinicalSettingsChange,
  type ClinicalSettingsChanges,
  type UpdateClinicalSettingsRequest,
  type ValidationIssue,
} from '@shifa/contracts';
import { auditEvent, clinicalSetup, type Tx, vitalRange } from '@shifa/db';
import { and, desc, eq, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { reviewOf } from '../clinical-lists/index.ts';
import { clinicValues, UNSIGNED_AFTER_HOURS_KEY, writeClinicValue } from '../settings/index.ts';
import {
  lockSetup,
  offeredRanges,
  rangeOf,
  rangesInForce,
  type SetupRow,
  VITAL_RANGE_VERSIONS,
  type VitalRangeVersions,
} from './vital-ranges.ts';

const EVENT = 'clinical.settings_changed';

/** One change as its audit row keeps it (the row's `data`), flat for the audit table. */
interface Change {
  key: string;
  before: VitalRange | string | null;
  after: VitalRange | string | null;
}

/** A side of a change in the audit row's `data`: `[low, high]`, one value, or null (default). */
const sideOf = (side: Change['before']): string | string[] | null =>
  side === null || typeof side === 'string' ? side : [side.low, side.high];

function shown(side: unknown): ClinicalSettingsChange['before'] {
  if (Array.isArray(side)) return { low: String(side[0]), high: String(side[1]), value: null };
  return { low: null, high: null, value: typeof side === 'string' ? side : null };
}

/** 400 with every bound and hour the rules refuse. */
function check({ ranges = [], unsignedAfterHours: hours }: UpdateClinicalSettingsRequest): void {
  const issues: ValidationIssue[] = [];
  const refuse = (path: string, reason: ValidationIssue['reason']) =>
    issues.push({ path: `body.${path}`, code: 'custom', reason });
  for (const [i, { vital, band, low, high }] of ranges.entries()) {
    const at = `ranges.${String(i)}`;
    if (!isClassified(vital, band)) refuse(`${at}.band`, 'band_not_classified');
    if (low === null || high === null) continue;
    let read = true;
    for (const [side, text] of [
      ['low', low],
      ['high', high],
    ] as const) {
      const problem = vitalProblem(vital, text);
      if (problem === null) continue;
      read = false;
      refuse(`${at}.${side}`, problem === 'scale' ? 'scale' : 'outside_limits');
    }
    if (read && (tenths(low) ?? 0n) > (tenths(high) ?? 0n)) refuse(`${at}.low`, 'low_above_high');
  }
  const { unsignedHoursMin, unsignedHoursMax } = CLINICAL_SETTING_RULES;
  if (hours !== undefined && (hours < unsignedHoursMin || hours > unsignedHoursMax)) {
    refuse('unsignedAfterHours', 'hours_range');
  }
  if (issues.length > 0) throw new RequestValidationError(issues);
}

/**
 * 409 when the settings on the screen were another clinic's: the session moved in another window.
 * The clinic is always the scope's; what the body names is only compared with it.
 */
function sameClinic(scope: RequestScope, clinicId: string): void {
  if (clinicId !== scope.tenantId) throw new ApiError(409, 'stale');
}

@Injectable()
export class ClinicalSettingsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(VITAL_RANGE_VERSIONS) private readonly versions: VitalRangeVersions,
  ) {}

  read(scope: RequestScope): Promise<ClinicalSettings> {
    return this.tenants.run(scope, (tx) => this.#view(tx, scope.tenantId));
  }

  update(
    scope: RequestScope,
    body: UpdateClinicalSettingsRequest,
    requestId: string,
  ): Promise<ClinicalSettings> {
    check(body);
    sameClinic(scope, body.clinicId);
    return this.tenants.run(scope, async (tx) => {
      const setup = await lockSetup(tx, scope.tenantId, this.versions);
      if (setup.version !== body.expectVersion) throw await this.#stale(tx, setup);
      const changes: Change[] = [];
      for (const range of body.ranges ?? []) {
        const change = await this.#range(tx, scope, range);
        if (change) changes.push(change);
      }
      if (body.unsignedAfterHours !== undefined) {
        const written = await writeClinicValue(tx, {
          tenantId: scope.tenantId,
          userId: scope.userId,
          key: UNSIGNED_AFTER_HOURS_KEY,
          value: body.unsignedAfterHours,
        });
        if (written) {
          changes.push({
            key: 'unsigned_after_hours',
            before: String(written.before),
            after: String(body.unsignedAfterHours),
          });
        }
      }
      if (changes.length > 0) await this.#save(tx, scope, setup, changes, requestId);
      return this.#view(tx, scope.tenantId);
    });
  }

  /** The owner takes the ranges the platform offers now; the clinic's own stay (gap 26). */
  acceptPlatform(
    scope: RequestScope,
    { clinicId, version }: AcceptPlatformRangesRequest,
    requestId: string,
  ): Promise<ClinicalSettings> {
    sameClinic(scope, clinicId);
    return this.tenants.run(scope, async (tx) => {
      const setup = await lockSetup(tx, scope.tenantId, this.versions);
      const { offered, hidden } = await offeredRanges(tx, this.versions);
      if (hidden || version !== offered.version) throw await this.#stale(tx, setup);
      if (setup.rangesVersion !== version) {
        const change = { key: 'platform_ranges', before: setup.rangesVersion, after: version };
        await this.#save(tx, scope, setup, [change], requestId, version);
      }
      return this.#view(tx, scope.tenantId);
    });
  }

  /** «سجل التغييرات», newest first, from the audit table (improvement 22). */
  changes(scope: RequestScope, before: string | undefined): Promise<ClinicalSettingsChanges> {
    return this.tenants.run(scope, async (tx) => {
      const mine = and(eq(auditEvent.tenantId, scope.tenantId), eq(auditEvent.event, EVENT));
      const last = alias(auditEvent, 'last_change');
      // Compared in the database: a save's rows share one time, finer than a Date. An id that is no
      // change of this clinic is followed by none.
      const older = sql`(${auditEvent.at}, ${auditEvent.id}) < (${tx
        .select({ at: last.at, id: last.id })
        .from(last)
        .where(
          and(eq(last.tenantId, scope.tenantId), eq(last.event, EVENT), eq(last.id, before ?? '')),
        )})`;
      const rows = await tx
        .select()
        .from(auditEvent)
        .where(before === undefined ? mine : and(mine, older))
        .orderBy(desc(auditEvent.at), desc(auditEvent.id))
        .limit(CLINICAL_SETTING_RULES.changesPage + 1);
      const page = rows.slice(0, CLINICAL_SETTING_RULES.changesPage);
      const names = await namesByUser(
        tx,
        page.map((r) => r.actorId),
      );
      return {
        items: page.map((r) => ({
          id: r.id,
          at: r.at.toISOString(),
          byName: r.actorId ? (names.get(r.actorId) ?? null) : null,
          key: String(r.data['key']),
          before: shown(r.data['before']),
          after: shown(r.data['after']),
        })),
        next: rows.length > page.length ? (page.at(-1)?.id ?? null) : null,
      };
    });
  }

  /** Sets or restores one range; null when it already was so. */
  async #range(
    tx: Tx,
    scope: RequestScope,
    { vital, band, low, high }: ClinicalRangeInput,
  ): Promise<Change | null> {
    const own = (await rangesInForce(tx, scope.tenantId, this.versions)).own.get(
      `${vital}:${band}`,
    );
    const after =
      low === null || high === null
        ? null
        : { low: canonicalVital(vital, low), high: canonicalVital(vital, high) };
    if (own?.low === after?.low && own?.high === after?.high) return null;
    const set = {
      low: after?.low ?? null,
      high: after?.high ?? null,
      setBy: scope.userId,
      setAt: this.clock.now(),
    };
    await tx
      .insert(vitalRange)
      .values({ tenantId: scope.tenantId, vital, ageBand: band, ...set })
      .onConflictDoUpdate({
        target: [vitalRange.tenantId, vitalRange.vital, vitalRange.ageBand],
        set,
      });
    const before = own ? { low: own.low, high: own.high } : null;
    return { key: `range:${vital}:${band}`, before, after };
  }

  /** The next version of the settings and one audit row per change. */
  async #save(
    tx: Tx,
    scope: RequestScope,
    setup: SetupRow,
    changes: readonly Change[],
    requestId: string,
    rangesVersion: string = setup.rangesVersion,
  ): Promise<void> {
    await tx
      .update(clinicalSetup)
      .set({
        version: setup.version + 1,
        rangesVersion,
        updatedBy: scope.userId,
        updatedAt: this.clock.now(),
      })
      .where(eq(clinicalSetup.tenantId, scope.tenantId));
    await tx.insert(auditEvent).values(
      changes.map((c) => ({
        tenantId: scope.tenantId,
        actorId: scope.userId,
        targetId: scope.tenantId,
        event: EVENT,
        requestId,
        // The version a reading's marks name (`vital_set.range_version`).
        data: {
          key: c.key,
          version: setup.version + 1,
          before: sideOf(c.before),
          after: sideOf(c.after),
        },
      })),
    );
  }

  async #stale(tx: Tx, setup: SetupRow): Promise<ApiError> {
    const names = await namesByUser(tx, [setup.updatedBy]);
    return ApiError.stale({
      updatedAt: (setup.updatedAt ?? setup.createdAt).toISOString(),
      updatedByName: setup.updatedBy ? (names.get(setup.updatedBy) ?? null) : null,
    });
  }

  async #view(tx: Tx, tenantId: string): Promise<ClinicalSettings> {
    const ranges = await rangesInForce(tx, tenantId, this.versions);
    const values = await clinicValues(tx, tenantId, [UNSIGNED_AFTER_HOURS_KEY]);
    const names = await namesByUser(
      tx,
      [...ranges.own.values()].map((r) => r.setBy),
    );
    const { platform } = ranges;
    const review = await reviewOf(tx, 'vital_ranges', platform.version);
    return {
      ranges: RANGED_VITALS.flatMap((vital) =>
        VITAL_BANDS.map((band) => {
          const { range, source, own } = rangeOf(ranges, vital, band);
          return {
            vital,
            band,
            low: range?.low ?? null,
            high: range?.high ?? null,
            source,
            setByName: own ? (names.get(own.setBy) ?? null) : null,
            setOn: own?.setAt.toISOString() ?? null,
          };
        }),
      ),
      platform: {
        version: platform.version,
        reviewedByName: review?.reviewerName ?? null,
        reviewedOn: review?.reviewedOn ?? null,
        newVersion: ranges.newVersion,
        hidden: ranges.hidden,
      },
      limits: RANGED_VITALS.map((vital) => ({ vital, ...VITAL_RULES[vital] })),
      unsignedAfterHours: Number(values.get(UNSIGNED_AFTER_HOURS_KEY)),
      version: ranges.version,
    };
  }
}
