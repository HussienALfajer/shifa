// A visit's diagnoses (spec A-07 criteria 11, 12, 28, 37, 39, 40, 60; slice A-07-04; the screen
// contract's «منتقي التشخيص» rows), by the visit's own doctor while it is a draft: added from the
// curated list, a favourite, a recent one or free text, changed and removed. The same diagnosis
// twice in a visit is refused, by code or by name. The list's search works only while a version is
// live; a code is taken from any version clinics were ever given, so what a device kept offline and
// the favourites of a hidden list still save (gap 9). A repeated command answers what it added.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AddDiagnosisRequest,
  type ChangeDiagnosisRequest,
  DIAGNOSIS_RULES,
  type Diagnosis,
  type DiagnosisSearchRequest,
  type DiagnosisSearchResult,
} from '@shifa/contracts';
import type { AuditEventName, Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { versionsGiven } from '../clinical-lists/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { visitSignal } from '../realtime/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import {
  changeDiagnosis,
  type DiagnosisRow,
  diagnosesOf,
  diagnosisView,
  favouritesOf,
  findDiagnosis,
  insertDiagnosis,
  removeDiagnosis,
  removedDiagnosis,
} from './diagnoses-store.ts';
import {
  DIAGNOSIS_LISTS,
  type DiagnosisLists,
  itemOf,
  liveList,
  type NamedRow,
  namedOf,
  sameDiagnosis,
  searchList,
} from './diagnosis-list.ts';
import { assertOwn, type ClinicalWho, readable, readableVisit } from './visit-access.ts';
import {
  auditVisit,
  type ClinicalActor,
  heldCommand,
  keepCommand,
  lockVisit,
  touchVisit,
  type VisitRow,
} from './visit-store.ts';

type Actor = ClinicalActor & { userId: string };

const invalid = (field: string, reason: 'not_lateral' | 'unknown_diagnosis') =>
  new RequestValidationError([{ path: `body.${field}`, code: 'custom', reason }]);

@Injectable()
export class DiagnosesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(DIAGNOSIS_LISTS) private readonly lists: DiagnosisLists,
  ) {}

  search(
    who: ClinicalWho,
    { query, limit, visitId }: DiagnosisSearchRequest,
  ): Promise<DiagnosisSearchResult> {
    return this.tenants.run(who.scope, async (tx) => {
      const visit = visitId === undefined ? null : await readableVisit(tx, who, visitId);
      // `inVisit` tells what the visit holds: only to the doctor writing it, who opened it.
      if (visit) assertOwn(who, visit);
      const live = await liveList(tx, this.lists);
      if (!live) throw new ApiError(409, 'list_hidden');
      const me = visit ? visit.me : await memberOfUser(tx, who.scope.userId);
      const favourites = me === null ? [] : await favouritesOf(tx, me);
      const held = visit ? await diagnosesOf(tx, visit.row.id) : [];
      const starred = new Set(favourites.map((f) => f.code));
      const views = held.map((d) => namedOf(this.lists, d));
      return {
        items: searchList(live, query, limit).map(({ item, match }) => ({
          ...item,
          match,
          favourite: starred.has(item.code),
          inVisit: views.some((v) => sameDiagnosis(v, { kind: 'list', list: item, text: null })),
        })),
      };
    });
  }

  add(
    who: ClinicalWho,
    visitId: string,
    body: AddDiagnosisRequest,
    requestId: string,
  ): Promise<Diagnosis> {
    const { tenantId, userId } = who.scope;
    const { commandId, deviceTime, ...sent } = body;
    const hash = this.hashes.of([visitId, sent]);
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      const row = await this.#ownVisit(tx, who, visitId);
      if (command) {
        const same =
          command.kind === 'diagnosis_add' &&
          command.userId === userId &&
          command.result.body === hash;
        const { targetId } = command;
        const added = same
          ? ((await findDiagnosis(tx, targetId)) ?? (await removedDiagnosis(tx, targetId)))
          : undefined;
        if (!added) throw new ApiError(409, 'command_id_taken');
        return diagnosisView(this.lists, added);
      }
      if (row.state !== 'draft') throw new ApiError(409, 'visit_signed');
      const named = await this.#named(tx, body);
      if (body.laterality !== null) this.#assertSide(named);
      const view = namedOf(this.lists, named);
      const held = await diagnosesOf(tx, visitId);
      if (held.some((d) => sameDiagnosis(namedOf(this.lists, d), view))) {
        throw new ApiError(409, 'duplicate_diagnosis');
      }
      if (held.length >= DIAGNOSIS_RULES.visitMax) throw new ApiError(409, 'diagnosis_limit');
      const actor: Actor = { tenantId, userId, requestId, at: this.clock.now() };
      const { laterality, certainty } = body;
      const added = await insertDiagnosis(tx, actor, visitId, { ...named, laterality, certainty });
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'diagnosis_add',
        targetId: added.id,
        result: { body: hash },
        userId,
        deviceTime: new Date(deviceTime),
      });
      await this.#changed(tx, actor, row, 'clinical.diagnosis_added', added);
      return diagnosisView(this.lists, added);
    });
  }

  change(
    who: ClinicalWho,
    visitId: string,
    id: string,
    { expectVersion, ...set }: ChangeDiagnosisRequest,
    requestId: string,
  ): Promise<Diagnosis> {
    return this.tenants.run(who.scope, async (tx) => {
      const { row, current } = await this.#writable(tx, who, visitId, id, expectVersion);
      if (set.laterality) this.#assertSide(current);
      const next = {
        laterality: set.laterality === undefined ? current.laterality : set.laterality,
        certainty: set.certainty ?? current.certainty,
        status: set.status ?? current.status,
      };
      const fields = (['laterality', 'certainty', 'status'] as const).filter(
        (f) => next[f] !== current[f],
      );
      if (fields.length === 0) return diagnosisView(this.lists, current);
      const actor = this.#actor(who, requestId);
      const changed = await changeDiagnosis(tx, actor, current, next);
      await this.#changed(tx, actor, row, 'clinical.diagnosis_changed', changed, fields);
      return diagnosisView(this.lists, changed);
    });
  }

  remove(
    who: ClinicalWho,
    visitId: string,
    id: string,
    expectVersion: number,
    requestId: string,
  ): Promise<void> {
    return this.tenants.run(who.scope, async (tx) => {
      const { row, current } = await this.#writable(tx, who, visitId, id, expectVersion);
      const actor = this.#actor(who, requestId);
      await removeDiagnosis(tx, actor, current);
      await this.#changed(tx, actor, row, 'clinical.diagnosis_removed', current);
    });
  }

  #actor({ scope }: ClinicalWho, requestId: string): Actor {
    const { tenantId, userId } = scope;
    return { tenantId, userId, requestId, at: this.clock.now() };
  }

  /** The member's own visit, locked; 404 when they may not read it, 403 when another's. */
  async #ownVisit(tx: Tx, who: ClinicalWho, id: string): Promise<VisitRow> {
    const visit = await readable(tx, who, await lockVisit(tx, id));
    assertOwn(who, visit);
    return visit.row;
  }

  /** A diagnosis of the member's own draft, at the version they read. */
  async #writable(
    tx: Tx,
    who: ClinicalWho,
    visitId: string,
    id: string,
    expectVersion: number,
  ): Promise<{ row: VisitRow; current: DiagnosisRow }> {
    const row = await this.#ownVisit(tx, who, visitId);
    if (row.state !== 'draft') throw new ApiError(409, 'visit_signed');
    const current = await findDiagnosis(tx, id);
    if (current?.visitId !== visitId) throw new NotFoundException();
    if (current.version !== expectVersion) {
      const names = await namesByUser(tx, [current.savedBy]);
      throw ApiError.stale({
        updatedAt: current.savedAt.toISOString(),
        updatedByName: names.get(current.savedBy) ?? null,
      });
    }
    return { row, current };
  }

  /** What is added: free text, or an item of a version clinics were given. */
  async #named(tx: Tx, { kind, code, listVersion, text }: AddDiagnosisRequest): Promise<NamedRow> {
    if (kind === 'free_text') return { kind, code: null, listVersion: null, text: text ?? '' };
    const list = this.lists.find((l) => l.version === listVersion);
    const known =
      list !== undefined &&
      itemOf(list, code ?? '') !== undefined &&
      (await versionsGiven(tx, 'diagnoses')).has(list.version);
    if (!known) throw invalid('code', 'unknown_diagnosis');
    return { kind, code: code ?? null, listVersion: list.version, text: null };
  }

  /** A side belongs to free text and to the list's `lateral` items (criterion 40). */
  #assertSide(row: NamedRow): void {
    if (namedOf(this.lists, row).list?.lateral === false) {
      throw invalid('laterality', 'not_lateral');
    }
  }

  /** The visit's next version, its audit row (ids, version and field names) and its signal. */
  async #changed(
    tx: Tx,
    actor: Actor,
    { id, patientId }: VisitRow,
    event: AuditEventName,
    diagnosis: DiagnosisRow,
    fields?: readonly string[],
  ): Promise<void> {
    const row = await touchVisit(tx, actor, id);
    await auditVisit(tx, actor, event, id, {
      patientId,
      diagnosisId: diagnosis.id,
      version: diagnosis.version,
      ...(fields ? { fields } : {}),
    });
    await visitSignal(tx, actor.tenantId, id, row.version);
  }
}
