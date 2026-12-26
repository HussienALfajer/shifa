// The owner's merge of two charts (spec A-03 criteria 8, 20, 34, 35; slice A-03-08; OD-139). The
// preview and the merge run in the scope the guard checked; "my patients only" applies to both
// charts (404 for one the member may not see). The merge is one transaction: both charts are
// locked in id order (two merges of overlapping charts wait for each other, never deadlock), each
// must be active (409 `patient_not_active`) and unchanged since the preview (409 `stale`); then
// every registered merge step moves or removes the other chart's rows (merge-steps.ts), the other
// chart becomes merged (read-only in the database too), and the kept chart takes the chosen
// identity. A merge cannot be undone. Audit `patient.merged` on the kept chart: the other chart's
// id and the field keys taken from it, never a value. Both answers carry chart data, so each
// writes `patient.chart_viewed` rows (criterion 18): the preview one per chart (with the
// custom field values it is about to delete, and those kept instead), the merge one for the kept
// summary.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  MergePreviewQuery,
  PatientMergePreview,
  PatientMergeRequest,
  PatientMergeResult,
} from '@shifa/contracts';
import { patient, type Tx } from '@shifa/db';
import { asc, eq } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { ChartHashKey } from '../identity/index.ts';
import { audit } from './chart-input.ts';
import {
  type ChartReader,
  type ChartRow,
  chartView,
  findChart,
  type MemberAccess,
  nextStamp,
  readerIn,
  staleError,
} from './charts.ts';
import { doctorRows, treatingDoctorsOf } from './doctors.ts';
import { relationOn } from './family.ts';
import { fieldsDroppedBy, fieldsFilledBy } from './fields/field-merge.ts';
import { loadFields } from './fields/field-store.ts';
import { holds } from './fields/field-values.ts';
import { endLinksOfOther, settleMergedLinks } from './link-changes.ts';
import { differencesOf, mergedIdentity, previewCards } from './merge.ts';
import { clinicalCountsOf } from './merge-clinical.ts';
import { runMergeSteps } from './merge-steps.ts';
import { namesChanged, writeNameKey } from './name-keys.ts';
import { onlineChartOf } from './online-join.ts';
import { chartViewRow, writeChartView } from './reads.ts';

const notActive = () => new ApiError(409, 'patient_not_active');
const invalid = (path: string) => new RequestValidationError([{ path, code: 'custom' }]);

@Injectable()
export class PatientMergeService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ChartHashKey) private readonly hashKey: ChartHashKey,
  ) {}

  /** Criteria 8, 34: both charts, the differing fields, what is filled and joined. */
  async preview(
    scope: RequestScope,
    access: MemberAccess,
    id: string,
    query: MergePreviewQuery,
    requestId: string,
  ): Promise<PatientMergePreview> {
    if (query.other === id) throw invalid('query.other');
    if (query.keep !== undefined && query.keep !== id && query.keep !== query.other) {
      throw invalid('query.keep');
    }
    const { preview, reads } = await this.tenants.run(scope, async (tx) => {
      const reader = await readerIn(tx, scope, access, this.clock.now());
      const [a, b] = await this.#both(tx, reader, id, query.other, false);
      // The older chart (lower file number) is kept unless `keep` names one (spec gap 10).
      const keepId = query.keep ?? (a.fileNumber < b.fileNumber ? a.id : b.id);
      const [keep, other] = keepId === a.id ? [a, b] : [b, a];
      const cards = await previewCards(tx, [keep, other]);
      const live = await loadFields(tx, reader.now);
      const fields = live.filter(
        ({ row }) => row.state === 'active' && holds(reader.roles, row.viewRoles),
      );
      const dropped = await fieldsDroppedBy(tx, keep.id, other.id, live, reader.roles);
      const keptDoctors = new Set((await treatingDoctorsOf(tx, keep.id)).map((d) => d.memberId));
      const joined = (await treatingDoctorsOf(tx, other.id)).filter(
        (d) => !keptDoctors.has(d.memberId),
      );
      const keepCard = cards.get(keep.id);
      const otherCard = cards.get(other.id);
      if (!keepCard || !otherCard) throw new Error('preview cards not read');
      const shown = {
        [keep.id]: dropped.fieldsDropped.map((f) => f.keep),
        [other.id]: dropped.fieldsDropped.map((f) => f.other),
      };
      const rows = [keep, other].map((r) =>
        chartViewRow({ id: r.id, fields: shown[r.id] ?? [] }, scope, access, requestId),
      );
      if (scope.readOnly !== true) for (const row of rows) await writeChartView(tx, scope, row);
      return {
        reads: rows,
        preview: {
          keep: keepCard,
          other: otherCard,
          ...differencesOf(keep, other),
          fieldsFilled: await fieldsFilledBy(tx, keep.id, other.id, fields),
          ...dropped,
          doctorsJoined: joined.map((d) => ({ name: d.name })),
          familyPhone: keep.contactPhone,
          clinicalCounts: await clinicalCountsOf(tx, other.id),
          expectedUpdatedAt: {
            keep: keep.updatedAt.toISOString(),
            other: other.updatedAt.toISOString(),
          },
        },
      };
    });
    if (scope.readOnly === true) for (const row of reads) await this.tenants.recordRead(scope, row);
    return preview;
  }

  /** Criteria 8, 20, 34, 35: merges `input.otherId` into `keepId`; cannot be undone. */
  merge(
    scope: RequestScope,
    access: MemberAccess,
    keepId: string,
    input: PatientMergeRequest,
    requestId: string,
  ): Promise<PatientMergeResult> {
    if (input.otherId === keepId) throw invalid('body.otherId');
    return this.tenants.run(scope, async (tx) => {
      const reader = await readerIn(tx, scope, access, this.clock.now());
      const [a, b] = await this.#both(tx, reader, keepId, input.otherId, true);
      const [keep, other] = a.id === keepId ? [a, b] : [b, a];
      for (const [row, expected] of [
        [keep, input.expectedUpdatedAt.keep],
        [other, input.expectedUpdatedAt.other],
      ] as const) {
        if (Date.parse(expected) !== row.updatedAt.getTime()) throw await staleError(tx, row);
      }
      const { identity, taken } = mergedIdentity(keep, other, input.choices);
      const latest = keep.updatedAt > other.updatedAt ? keep.updatedAt : other.updatedAt;
      const at = nextStamp(reader.now, latest);
      // What the steps change on the kept chart, audited as an edit would be (security review M2).
      const filled = await fieldsFilledBy(tx, keep.id, other.id, await loadFields(tx, reader.now));
      const keptDoctors = new Set((await treatingDoctorsOf(tx, keep.id)).map((d) => d.memberId));
      const joined = (await treatingDoctorsOf(tx, other.id))
        .map((d) => d.memberId)
        .filter((id) => !keptDoctors.has(id))
        .sort();
      const merged = { ...keep, ...identity };
      const actor = { scope, requestId, now: at };
      for (const [online, existing] of [
        [keep, other],
        [other, keep],
      ] as const) {
        const isOnline = (await onlineChartOf(tx, online.id)) !== undefined;
        const { key } = this.hashKey;
        if (isOnline) await endLinksOfOther(tx, actor, { online, existing, key });
      }
      await settleMergedLinks(tx, actor, { keep, other, merged });
      await runMergeSteps(tx, {
        tenantId: scope.tenantId,
        keepId: keep.id,
        otherId: other.id,
        actorId: scope.userId,
        requestId,
        at,
      });
      // A previous number is unique in the clinic. When the kept chart takes the other's, the two
      // swap while both are active, so the number left behind stays on the merged row and keeps
      // leading to the kept chart in search (review N1).
      const swap = taken.includes('previousFileNumber');
      if (swap) {
        await tx.update(patient).set({ previousFileNumber: null }).where(eq(patient.id, other.id));
        await tx
          .update(patient)
          .set({ previousFileNumber: identity.previousFileNumber })
          .where(eq(patient.id, keep.id));
      }
      await tx
        .update(patient)
        .set({
          state: 'merged',
          mergedIntoId: keep.id,
          ...(swap ? { previousFileNumber: keep.previousFileNumber } : {}),
          updatedBy: scope.userId,
          updatedAt: at,
        })
        .where(eq(patient.id, other.id));
      // The kept phone decides the family (criterion 34); a holder merged on that phone hands
      // the mark to the kept chart.
      const onOtherPhone = identity.contactPhone === other.contactPhone;
      const relation =
        identity.contactPhone !== keep.contactPhone || (onOtherPhone && other.relation === 'holder')
          ? await relationOn(tx, scope.tenantId, identity.contactPhone, keep.id, {
              requested: onOtherPhone && other.relation === 'holder' ? 'holder' : undefined,
              current: keep.relation,
              samePhone: identity.contactPhone === keep.contactPhone,
            })
          : keep.relation;
      const [row] = await tx
        .update(patient)
        .set({ ...identity, relation, updatedBy: scope.userId, updatedAt: at })
        .where(eq(patient.id, keep.id))
        .returning();
      if (!row) throw new NotFoundException();
      if (namesChanged(keep, identity)) await writeNameKey(tx, row);
      await audit(tx, scope, 'patient.merged', keep.id, requestId, {
        mergedId: other.id,
        fields: taken,
      });
      // The kept chart's changes the owner did not choose field by field: the second phone filled,
      // the relation decided by the phone, custom fields filled (keys only), doctors joined.
      const implicit: Record<string, true> = {
        ...(row.secondPhone !== keep.secondPhone && !taken.includes('secondPhone')
          ? { secondPhone: true }
          : {}),
        ...(row.relation !== keep.relation ? { relation: true } : {}),
      };
      if (Object.keys(implicit).length > 0 || filled.length > 0) {
        await audit(tx, scope, 'patient.edited', keep.id, requestId, {
          ...implicit,
          ...(filled.length > 0 ? { fields: filled.map((f) => f.key) } : {}),
        });
      }
      for (const part of doctorRows({ added: joined, removed: [] })) {
        await audit(tx, scope, 'patient.doctors_changed', keep.id, requestId, { ...part });
      }
      return this.#result(tx, scope, row, reader, requestId);
    });
  }

  /**
   * Both charts the member may see (else 404), active (else 409); with `lock`, locked one after
   * the other in id order.
   */
  async #both(
    tx: Tx,
    reader: ChartReader,
    first: string,
    second: string,
    lock: boolean,
  ): Promise<[ChartRow, ChartRow]> {
    const rows: ChartRow[] = [];
    for (const id of [first, second].sort()) {
      const row = await findChart(tx, id, reader.viewer, { lock });
      if (!row) throw new NotFoundException();
      rows.push(row);
    }
    const [a, b] = rows;
    if (!a || !b) throw new NotFoundException();
    if (a.state !== 'active' || b.state !== 'active') throw notActive();
    return [a, b];
  }

  /** The kept summary with every number merged into it, and its read row. */
  async #result(
    tx: Tx,
    scope: RequestScope,
    row: ChartRow,
    reader: ChartReader,
    requestId: string,
  ): Promise<PatientMergeResult> {
    const view = await chartView(tx, row, reader);
    await writeChartView(tx, scope, chartViewRow(view, scope, reader.access, requestId));
    const merged = await tx
      .select({ fileNumber: patient.fileNumber })
      .from(patient)
      .where(eq(patient.mergedIntoId, row.id))
      .orderBy(asc(patient.fileNumber));
    return { ...view, mergedFileNumbers: merged.map((m) => m.fileNumber) };
  }
}
