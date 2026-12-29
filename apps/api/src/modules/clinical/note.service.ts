// The draft note's save (spec A-07 criteria 7, 28, 31, 62; slice A-07-02; the contract's «Typing»
// row): the changed sections, each over the version it was typed on, under the visit's lock. A
// section saved elsewhere since is a conflict: nothing of it is written, the others are, and the
// answer is 409 `stale_visit` with what the server holds of the stale ones and the new versions of
// the saved ones. The same text as the server's is never a conflict. A repeated command answers what
// it answered the first time. The sections' keys and lengths are checked against the version of the
// template the visit was opened with (@shifa/clinical-templates), never the client's word.
import { isDeepStrictEqual } from 'node:util';
import { Inject, Injectable } from '@nestjs/common';
import { answerProblem } from '@shifa/clinical-templates';
import type {
  SaveNoteRequest,
  SaveNoteResult,
  VisitConflict,
  VisitSection,
} from '@shifa/contracts';
import type { ClinicalCommandResult, Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { visitSignal } from '../realtime/index.ts';
import { copiedMarks, isCopyOf } from './copied-sections.ts';
import { assertOwn, type ClinicalWho, type ReadableVisit, readable } from './visit-access.ts';
import {
  auditVisit,
  type ClinicalActor,
  heldCommand,
  keepCommand,
  lockVisit,
  type NotedRecords,
  type SectionRow,
  sectionsOf,
  touchVisit,
  type VisitRow,
  writeSection,
} from './visit-store.ts';
import { visitViewRow, writeView } from './visit-view.ts';

type Sent = SaveNoteRequest['sections'][number];

interface Outcome {
  saved: VisitSection[];
  conflicts: VisitConflict[];
  /** The visit as it is after the save. */
  row: VisitRow;
}

/** 400 with each section the visit's template does not have or that is too long. */
function assertAnswers(row: VisitRow, sections: readonly Sent[]): void {
  const template = { url: row.templateUrl, version: row.templateVersion };
  const issues = sections.flatMap((s, i) => {
    const reason = answerProblem(template, s.linkId, s.text);
    if (reason === null) return [];
    const field = reason === 'unknown_link_id' ? 'linkId' : 'text';
    return [{ path: `body.sections.${String(i)}.${field}`, code: 'custom' as const, reason }];
  });
  if (issues.length > 0) throw new RequestValidationError(issues);
}

/** 400 `not_copied` for each section marked as a copy that is not one (criterion 34). */
async function assertCopies(
  tx: Tx,
  who: ClinicalWho,
  visit: ReadableVisit,
  sections: readonly Sent[],
): Promise<void> {
  const issues: { path: string; code: 'custom'; reason: 'not_copied' }[] = [];
  for (const [i, { linkId, text, copiedFrom }] of sections.entries()) {
    if (!copiedFrom) continue;
    if (await isCopyOf(tx, who, visit, { linkId, text, sourceId: copiedFrom })) continue;
    const path = `body.sections.${String(i)}.copiedFrom`;
    issues.push({ path, code: 'custom', reason: 'not_copied' });
  }
  if (issues.length > 0) throw new RequestValidationError(issues);
}

const notedIn = (row: SectionRow | undefined) =>
  (row?.dentalRecords ?? []).map(({ recordId, version }) => ({ recordId, version }));
const sameRecords = (a: NotedRecords, b: NotedRecords) => {
  const keys = (all: NotedRecords) =>
    all.map((r) => `${r.recordId} ${String(r.version)}`).toSorted();
  return isDeepStrictEqual(keys(a), keys(b));
};

/** A saved section with the id of the visit it was copied from. */
type SavedSection = Omit<VisitSection, 'copiedFrom'> & { source: string | null };

async function marked(
  tx: Tx,
  who: ClinicalWho,
  saved: readonly SavedSection[],
): Promise<VisitSection[]> {
  const marks = await copiedMarks(
    tx,
    who,
    saved.map((s) => s.source),
  );
  return saved.map(({ source, ...section }) => ({
    ...section,
    copiedFrom: marks.get(source ?? '') ?? null,
  }));
}

/** The stale sections as the server holds them. */
async function conflictsOf(
  tx: Tx,
  held: ReadonlyMap<string, SectionRow>,
  linkIds: readonly string[],
): Promise<VisitConflict[]> {
  const rows = linkIds.map((linkId) => ({ linkId, row: held.get(linkId) }));
  const names = await namesByUser(
    tx,
    rows.map((r) => r.row?.savedBy ?? null),
  );
  return rows.map(({ linkId, row }) => ({
    linkId,
    server: {
      text: row?.text ?? '',
      version: row?.version ?? 0,
      savedAt: row?.savedAt.toISOString() ?? null,
      byName: row ? (names.get(row.savedBy) ?? null) : null,
      dentalRecords: notedIn(row),
    },
  }));
}

@Injectable()
export class NoteService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
  ) {}

  /** What makes a repeat of a command the same save: its sections as sent. */
  #hash(sections: readonly Sent[]): string {
    return this.hashes.of(
      sections.map(({ linkId, baseVersion, text, copiedFrom, dentalRecords }) => [
        linkId,
        baseVersion,
        text,
        ...(copiedFrom === undefined ? [] : [copiedFrom]),
        ...(dentalRecords === undefined ? [] : [{ dentalRecords }]),
      ]),
    );
  }

  async save(
    who: ClinicalWho,
    id: string,
    body: SaveNoteRequest,
    requestId: string,
  ): Promise<SaveNoteResult> {
    const { saved, conflicts, row } = await this.tenants.run(who.scope, (tx) =>
      this.#saveIn(tx, who, id, body, requestId),
    );
    // Thrown after the commit: the sections without a conflict stay saved.
    if (conflicts.length > 0) {
      const stale = new ApiError(409, 'stale_visit');
      stale.figures = { conflicts, savedSections: saved };
      throw stale;
    }
    return { sections: saved, version: row.version, updatedAt: row.updatedAt.toISOString() };
  }

  async #saveIn(
    tx: Tx,
    who: ClinicalWho,
    id: string,
    body: SaveNoteRequest,
    requestId: string,
  ): Promise<Outcome> {
    const { tenantId, userId } = who.scope;
    const hash = this.#hash(body.sections);
    const command = await heldCommand(tx, tenantId, body.commandId);
    // Decided on the locked row: a queue move may have given the visit to another doctor while
    // this save waited.
    const locked = await readable(tx, who, await lockVisit(tx, id));
    assertOwn(who, locked);
    const { row } = locked;
    const viewed = visitViewRow(who, row, requestId);
    if (command) {
      const same =
        command.kind === 'note_save' &&
        command.targetId === id &&
        command.userId === userId &&
        command.result.body === hash;
      if (!same) throw new ApiError(409, 'command_id_taken');
      const again = await this.#again(tx, who, row, body, command.result);
      if (again.conflicts.length > 0) await writeView(tx, who, viewed);
      return again;
    }
    if (row.state !== 'draft') throw new ApiError(409, 'visit_signed');
    assertAnswers(row, body.sections);
    await assertCopies(tx, who, locked, body.sections);

    const actor = { tenantId, userId, requestId, at: this.clock.now() };
    const held = await sectionsOf(tx, id);
    const kept: SavedSection[] = [];
    const written: Record<string, number> = {};
    const stale: string[] = [];
    for (const { linkId, text, baseVersion, copiedFrom, dentalRecords } of body.sections) {
      const current = held.get(linkId);
      const version = current?.version ?? 0;
      const mark = current?.copiedFromVisitId ?? null;
      const sameText = text === (current?.text ?? '');
      const isMarked = copiedFrom === undefined || copiedFrom === mark;
      const isNamed =
        dentalRecords === undefined || sameRecords(dentalRecords, current?.dentalRecords ?? []);
      if (sameText && isMarked && isNamed) {
        kept.push({ linkId, text, version, source: mark });
      } else if (baseVersion !== version) stale.push(linkId);
      else {
        const source = copiedFrom === undefined ? (sameText ? mark : null) : copiedFrom;
        const next = { linkId, text, copiedFrom: source, dentalRecords };
        written[linkId] = await writeSection(tx, actor, id, next, current);
        kept.push({ linkId, text, version: written[linkId], source });
      }
    }
    const saved = await marked(tx, who, kept);
    const now =
      Object.keys(written).length > 0 ? await this.#changed(tx, actor, row, written) : row;
    await keepCommand(tx, {
      tenantId,
      id: body.commandId,
      kind: 'note_save',
      targetId: id,
      result: {
        body: hash,
        sections: Object.fromEntries(saved.map((s) => [s.linkId, s.version])),
        ...(stale.length > 0 ? { stale } : {}),
      },
      userId,
      deviceTime: new Date(body.deviceTime),
    });
    // A conflict's answer carries note text, so it is a read too (criterion 28).
    if (stale.length > 0) await writeView(tx, who, viewed);
    return { saved, conflicts: await conflictsOf(tx, held, stale), row: now };
  }

  /** The visit's new version, its audit row (keys and versions, never a text) and its signal. */
  async #changed(
    tx: Tx,
    actor: ClinicalActor,
    { id, patientId }: VisitRow,
    written: Readonly<Record<string, number>>,
  ): Promise<VisitRow> {
    const row = await touchVisit(tx, actor, id);
    await auditVisit(tx, actor, 'clinical.note_saved', id, {
      patientId,
      sections: Object.entries(written).map(([linkId, version]) => `${linkId}:${String(version)}`),
    });
    await visitSignal(tx, actor.tenantId, id, row.version);
    return row;
  }

  /** The answer of a command already made: what it saved, and the stale sections as held now. */
  async #again(
    tx: Tx,
    who: ClinicalWho,
    row: VisitRow,
    body: SaveNoteRequest,
    { sections = {}, stale = [] }: ClinicalCommandResult,
  ): Promise<Outcome> {
    const held = await sectionsOf(tx, row.id);
    const saved = body.sections.flatMap(({ linkId, text }) => {
      const version = sections[linkId];
      if (version === undefined) return [];
      // The mark as it was then: the row's while nothing was saved over it since.
      const now = held.get(linkId);
      const source = now?.version === version ? now.copiedFromVisitId : null;
      return [{ linkId, text, version, source }];
    });
    return {
      saved: await marked(tx, who, saved),
      conflicts: await conflictsOf(tx, held, stale),
      row,
    };
  }
}
