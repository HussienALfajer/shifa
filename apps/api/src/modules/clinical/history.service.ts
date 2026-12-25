// «التاريخ المرضي» (spec A-07 criteria 14, 28, 29, 49–51; slice A-07-05; the screen contract's
// rows). A chart's items are changed with what they were kept, and ended with a reason, never
// deleted. Writes hold the chart first (as a merge locks), then run one at a time on its history,
// so two people adding the same allergy get one item and one 409. Each write leaves an audit row
// of ids, the type and field names.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AddHistoryItemRequest,
  type AllergenList,
  type ChangeHistoryItemRequest,
  type EndHistoryItemRequest,
  HISTORY_FIELDS,
  HISTORY_RULES,
  type HistoryItem,
  type HistoryReviewResult,
  type HistoryRevisions,
  type NoKnownAllergy,
  type NoKnownAllergyResult,
  type PatientHistory,
} from '@shifa/contracts';
import { type AuditEventName, auditEvent, type Tx } from '@shifa/db';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { listState } from '../clinical-lists/index.ts';
import type { ClinicalChart } from '../patients/index.ts';
import {
  auditedRead,
  keptRecord,
  mayConfirm,
  mayEditHistory,
  recordViewRow,
  visibleRecord,
  writableRecord,
} from './chart-access.ts';
import { DIAGNOSIS_LISTS, type DiagnosisLists } from './diagnosis-list.ts';
import {
  ALLERGEN_LISTS,
  type AllergenLists,
  assertDisease,
  assertFields,
  assertNewAgent,
  fieldsAfter,
  invalidHistory,
  sameFields,
} from './history-input.ts';
import {
  activeHistory,
  addReview,
  changeItem,
  clinicDay,
  endItem,
  findItem,
  type HistoryRow,
  type HistoryType,
  type HistoryWriter,
  historyCount,
  historyViews,
  insertItem,
  lastReview,
  lastSaveOf,
  lockHistory,
  revisionsOfItem,
  saysOf,
  updateItem,
  wholeHistory,
} from './history-store.ts';
import { patientSays } from './told-by-patient.ts';
import type { ClinicalWho } from './visit-access.ts';
import { writeView } from './visit-view.ts';

/** An item held for a change, at the version its writer read. */
interface Held {
  tx: Tx;
  row: HistoryRow & { type: HistoryType };
  chart: ClinicalChart;
  writer: HistoryWriter;
}

@Injectable()
export class HistoryService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(DIAGNOSIS_LISTS) private readonly lists: DiagnosisLists,
    @Inject(ALLERGEN_LISTS) private readonly allergens: AllergenLists,
  ) {}

  get(who: ClinicalWho, patientId: string, requestId: string): Promise<PatientHistory> {
    return auditedRead(this.tenants, who, async (tx) => {
      const chart = await keptRecord(tx, who, patientId);
      const rows = await wholeHistory(tx, chart.id);
      const active = rows.filter((r) => r.endedOn === null);
      // An allergy the patient told of since then leaves the clinic's own row alone, and hides it.
      const stated = active.some((r) => r.type === 'allergy')
        ? undefined
        : active.find((r) => r.type === 'no_known_allergy');
      const edit = mayEditHistory(who, chart);
      const answer: PatientHistory = {
        patientId: chart.id,
        noKnownAllergy: stated ? await this.#stated(tx, stated) : null,
        items: await historyViews(tx, this.lists, rows, { edit, confirm: mayConfirm(who, chart) }),
        reviewed: await lastReview(tx, chart.id),
        patientSays: await patientSays(tx, chart.id),
        allowed: edit ? ['edit_history', 'mark_reviewed'] : [],
      };
      return { answer, row: recordViewRow(who, chart.id, 'history', requestId) };
    });
  }

  revisions(who: ClinicalWho, id: string, requestId: string): Promise<HistoryRevisions> {
    return auditedRead(this.tenants, who, async (tx) => {
      const row = await this.#item(tx, id);
      const chart = await visibleRecord(tx, who, row.patientId);
      const all = [row, ...(await revisionsOfItem(tx, id))];
      const names = await namesByUser(
        tx,
        all.map((r) => r.savedBy),
      );
      const revisions = all.map((r) => ({
        ...saysOf(this.lists, row.type, r.fields),
        flagged: r.flagged,
        at: r.savedAt.toISOString(),
        byName: names.get(r.savedBy) ?? null,
      }));
      return {
        answer: { revisions },
        row: recordViewRow(who, chart.id, 'history_revisions', requestId),
      };
    });
  }

  add(
    who: ClinicalWho,
    patientId: string,
    { type, flagged, ...said }: AddHistoryItemRequest,
    requestId: string,
  ): Promise<HistoryItem> {
    return this.#write(who, patientId, async (tx, chart, writer) => {
      const fields = fieldsAfter({}, said);
      assertFields(type, fields, {}, writer.today);
      await assertDisease(tx, this.lists, fields, {});
      if ((await historyCount(tx, chart.id)) >= HISTORY_RULES.itemsMax) {
        throw invalidHistory('type', 'history_full');
      }
      if (type === 'allergy') await this.#firstAllergy(tx, chart.id, fields.agent ?? '');
      const row = await insertItem(tx, writer, { patientId: chart.id, type, fields, flagged });
      await this.#audit(tx, writer, 'clinical.history_added', row, requestId, { type });
      if (type === 'allergy') await this.#endStatement(tx, writer, chart.id, requestId);
      return this.#view(tx, who, chart, row);
    });
  }

  /** «لا حساسية معروفة»: once; 409 while an allergy is active. */
  noKnownAllergy(
    who: ClinicalWho,
    patientId: string,
    requestId: string,
  ): Promise<NoKnownAllergyResult> {
    return this.#write(who, patientId, async (tx, chart, writer) => {
      const active = await activeHistory(tx, chart.id);
      if (active.some((r) => r.type === 'allergy')) throw new ApiError(409, 'allergies_recorded');
      let row = active.find((r) => r.type === 'no_known_allergy');
      if (!row) {
        const type = 'no_known_allergy';
        row = await insertItem(tx, writer, {
          patientId: chart.id,
          type,
          fields: {},
          flagged: false,
        });
        await this.#audit(tx, writer, 'clinical.history_added', row, requestId, { type });
      } else {
        // Nothing written, but it was read.
        await writeView(tx, who, recordViewRow(who, chart.id, 'history', requestId));
      }
      return { noKnownAllergy: await this.#stated(tx, row) };
    });
  }

  reviewed(who: ClinicalWho, patientId: string, requestId: string): Promise<HistoryReviewResult> {
    return this.#write(who, patientId, async (tx, chart, writer) => {
      await addReview(tx, writer, chart.id);
      await tx.insert(auditEvent).values({
        tenantId: writer.tenantId,
        actorId: writer.userId,
        targetId: chart.id,
        event: 'clinical.history_reviewed',
        requestId,
        data: {},
      });
      const reviewed = await lastReview(tx, chart.id);
      if (!reviewed) throw new Error('history review not written');
      return { reviewed };
    });
  }

  change(
    who: ClinicalWho,
    id: string,
    { expectVersion, flagged, ...said }: ChangeHistoryItemRequest,
    requestId: string,
  ): Promise<HistoryItem> {
    return this.#change(who, id, expectVersion, async ({ tx, row, chart, writer }) => {
      const fields = fieldsAfter(row.fields, said);
      const next = { fields, flagged: flagged ?? row.flagged };
      const same = sameFields(fields, row.fields);
      if (same && next.flagged === row.flagged) {
        await writeView(tx, who, recordViewRow(who, chart.id, 'history', requestId));
        return row;
      }
      assertFields(row.type, fields, row.fields, writer.today);
      await assertDisease(tx, this.lists, fields, row.fields);
      if (fields.agent !== undefined && fields.agent !== row.fields.agent) {
        assertNewAgent(this.allergens, await activeHistory(tx, chart.id), fields.agent, row.id);
      }
      // A doctor confirmed what it said then, not what it says now.
      const unsaid = same ? {} : { confirmedBy: null, confirmedAt: null };
      const changed = await changeItem(tx, writer, row, { ...next, ...unsaid });
      await this.#audit(tx, writer, 'clinical.history_changed', changed, requestId, {
        fields: [
          ...HISTORY_FIELDS.filter((f) => fields[f] !== row.fields[f]),
          ...(next.flagged === row.flagged ? [] : ['flagged']),
        ],
      });
      return changed;
    });
  }

  /** «لم يعد قائماً»: from today or a day before. */
  end(
    who: ClinicalWho,
    id: string,
    { expectVersion, on, reason }: EndHistoryItemRequest,
    requestId: string,
  ): Promise<HistoryItem> {
    return this.#change(who, id, expectVersion, async ({ tx, row, writer }) => {
      if (on > writer.today) throw invalidHistory('on', 'future_date');
      const ended = await endItem(tx, writer, row, on, reason);
      await this.#audit(tx, writer, 'clinical.history_ended', ended, requestId, {});
      return ended;
    });
  }

  /** «أكّده» (criterion 49): the clinic becomes the source, under the doctor who confirmed. */
  confirm(
    who: ClinicalWho,
    id: string,
    expectVersion: number,
    requestId: string,
  ): Promise<HistoryItem> {
    const assertSaid = (row: HistoryRow) => {
      if (row.source !== 'self_reported') throw new ApiError(409, 'not_self_reported');
    };
    const change = async ({ tx, row, chart, writer }: Held) => {
      const confirmed = await updateItem(tx, row, {
        source: 'clinic',
        confirmedBy: writer.userId,
        confirmedAt: writer.at,
      });
      await this.#audit(tx, writer, 'clinical.history_confirmed', confirmed, requestId, {});
      if (row.type === 'allergy') await this.#endStatement(tx, writer, chart.id, requestId);
      return confirmed;
    };
    return this.#change(who, id, expectVersion, change, assertSaid);
  }

  /** The allergy editor's common agents; none while the platform's list is hidden. */
  commonAgents(scope: RequestScope): Promise<AllergenList> {
    return this.tenants.run(scope, async (tx) => {
      const { live, hidden } = await listState(tx, 'allergens');
      const list = hidden ? undefined : this.allergens.find((l) => l.version === live);
      return {
        state: list ? 'live' : 'hidden',
        items: (list?.items ?? []).map(({ id, nameAr, nameEn }) => ({ id, nameAr, nameEn })),
      };
    });
  }

  #write<T>(
    who: ClinicalWho,
    patientId: string,
    work: (tx: Tx, chart: ClinicalChart, writer: HistoryWriter) => Promise<T>,
  ): Promise<T> {
    return this.tenants.run(who.scope, async (tx) => {
      const chart = await writableRecord(tx, who, patientId);
      await lockHistory(tx, chart.id);
      return work(tx, chart, this.#writer(who));
    });
  }

  #writer({ scope }: ClinicalWho): HistoryWriter {
    const at = this.clock.now();
    return { tenantId: scope.tenantId, userId: scope.userId, at, today: clinicDay(at) };
  }

  /** `work` on an active item at `expectVersion`, or 409 `stale` with who saved it last. */
  #change(
    who: ClinicalWho,
    id: string,
    expectVersion: number,
    work: (held: Held) => Promise<HistoryRow>,
    assertFirst: (row: HistoryRow) => void = () => undefined,
  ): Promise<HistoryItem> {
    return this.tenants.run(who.scope, async (tx) => {
      const found = await this.#item(tx, id);
      const chart = await writableRecord(tx, who, found.patientId);
      await lockHistory(tx, chart.id);
      // Again under the lock: another change, or a merge, may have come first.
      const row = await this.#item(tx, id);
      if (row.patientId !== chart.id) throw new NotFoundException();
      assertFirst(row);
      if (row.version !== expectVersion || row.endedOn !== null || row.combinedIntoId !== null) {
        const { at, by } = lastSaveOf(row);
        const names = await namesByUser(tx, [by]);
        throw ApiError.stale({
          updatedAt: at.toISOString(),
          updatedByName: names.get(by) ?? null,
        });
      }
      const next = await work({ tx, row, chart, writer: this.#writer(who) });
      return this.#view(tx, who, chart, next);
    });
  }

  /** An item by its id; the allergy statement is none (it has its own route). */
  async #item(tx: Tx, id: string): Promise<HistoryRow & { type: HistoryType }> {
    const row = await findItem(tx, id);
    if (!row || row.type === 'no_known_allergy') throw new NotFoundException();
    return { ...row, type: row.type };
  }

  async #firstAllergy(tx: Tx, patientId: string, agent: string): Promise<void> {
    assertNewAgent(this.allergens, await activeHistory(tx, patientId), agent);
  }

  /** An allergy recorded ends «لا حساسية معروفة» the same day (gap 20). */
  async #endStatement(
    tx: Tx,
    writer: HistoryWriter,
    patientId: string,
    requestId: string,
  ): Promise<void> {
    const rows = await activeHistory(tx, patientId);
    const stated = rows.find((r) => r.type === 'no_known_allergy');
    if (!stated) return;
    const ended = await endItem(tx, writer, stated, writer.today, null);
    await this.#audit(tx, writer, 'clinical.history_ended', ended, requestId, {});
  }

  async #stated(tx: Tx, row: HistoryRow): Promise<NoKnownAllergy> {
    const names = await namesByUser(tx, [row.recordedBy]);
    return { since: clinicDay(row.recordedAt), byName: names.get(row.recordedBy) ?? null };
  }

  async #view(
    tx: Tx,
    who: ClinicalWho,
    chart: ClinicalChart,
    row: HistoryRow,
  ): Promise<HistoryItem> {
    const rights = { edit: mayEditHistory(who, chart), confirm: mayConfirm(who, chart) };
    const [view] = await historyViews(tx, this.lists, [row], rights);
    if (!view) throw new Error('history item without a view');
    return view;
  }

  async #audit(
    tx: Tx,
    { tenantId, userId }: HistoryWriter,
    event: AuditEventName,
    row: HistoryRow,
    requestId: string,
    data: Record<string, string | readonly string[]>,
  ): Promise<void> {
    await tx.insert(auditEvent).values({
      tenantId,
      actorId: userId,
      targetId: row.id,
      event,
      requestId,
      data: { patientId: row.patientId, version: row.version, ...data },
    });
  }
}
