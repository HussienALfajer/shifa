// Attaching files to the chart (spec A-07 criteria 2, 22, 24, 25, 28, 53, 54; slice A-07-09; the
// screen contract's «إرفاق ملف» and gallery rows). The files themselves are the files module's: it
// gives a committed one once, and the link that opens it. Who sees and changes an attachment:
// attachment-views.ts; the visit it is linked to: attach-visits.ts.
// Every write holds the chart first, then the visit, as a merge does; it leaves an audit row of ids
// and codes (never the file's name or a typed note) and tells the open screens.
import { isDeepStrictEqual } from 'node:util';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AttachContext,
  type AttachmentList,
  type AttachmentSummary,
  type AttachRequest,
  type ChangeAttachmentRequest,
  type ClinicalAction,
  type clinicalAttachments,
  FILE_RULES,
  type FileLink,
  type HideAttachmentRequest,
  type RequestQuery,
  type ValidationIssueReason,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { type FileBytes, StoredFiles } from '../files/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import type { ClinicalChart } from '../patients/index.ts';
import { attachmentSignal } from '../realtime/index.ts';
import { DEFAULT_TIME_ZONE, memberOfUser, todayIn } from '../scheduling/index.ts';
import { namedVisit, visitInRoom, visitsToAttach } from './attach-visits.ts';
import {
  type AttachmentRights,
  AttachmentViews,
  assertActive,
  assertReaches,
  attachmentChart,
  heldAttachmentChart,
  keptAttachmentChart,
  mayAttach,
  mayCorrect,
  mayHide,
  mayRestore,
  rightsOn,
  sees,
  shownVisits,
} from './attachment-views.ts';
import {
  type AttachmentRow,
  changeAttachment,
  chartAttachments,
  findAttachment,
  hiddenCount,
  insertAttachment,
  lockAttachment,
} from './attachments-store.ts';
import { auditedRead, fileOpenedRow, recordHiddenRow, recordViewRow } from './chart-access.ts';
import { takeBack } from './release-store.ts';
import type { ClinicalWho } from './visit-access.ts';
import {
  auditVisit,
  type ClinicalActor,
  findVisit,
  heldCommand,
  keepCommand,
  lockVisit,
} from './visit-store.ts';
import { writeView } from './visit-view.ts';

type Actor = ClinicalActor & { userId: string };

const invalid = (path: string, reason: ValidationIssueReason) =>
  new RequestValidationError([{ path, code: 'custom', reason }]);

/** The teeth as sent, in order; 400 from who does not read the record, whose answers show none. */
function teethOf({ reads }: AttachmentRights, sent: readonly number[] | undefined) {
  if (sent === undefined) return undefined;
  if (!reads) throw invalid('body.teeth', 'teeth_not_allowed');
  return sent.toSorted((a, b) => a - b);
}

/** An attachment the member sees, with its chart and what they may do. */
interface Seen {
  row: AttachmentRow;
  chart: ClinicalChart;
  rights: AttachmentRights;
}

@Injectable()
export class AttachmentsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(StoredFiles) private readonly files: StoredFiles,
    @Inject(AttachmentViews) private readonly views: AttachmentViews,
  ) {}

  context(who: ClinicalWho, patientId: string, requestId: string): Promise<AttachContext> {
    return auditedRead(this.tenants, who, async (tx) => {
      const chart = await keptAttachmentChart(tx, who, patientId);
      return {
        answer: {
          visits: await visitsToAttach(tx, who, this.clock, chart.id),
          todayCount: await this.files.sentToday(tx, chart.id),
          dailyLimit: FILE_RULES.dailyLimit,
        },
        row: recordViewRow(who, chart.id, 'attachments', requestId),
      };
    });
  }

  list(
    who: ClinicalWho,
    patientId: string,
    { type, includeHidden }: RequestQuery<typeof clinicalAttachments>,
    requestId: string,
  ): Promise<AttachmentList> {
    return auditedRead(this.tenants, who, async (tx) => {
      const chart = await keptAttachmentChart(tx, who, patientId);
      const rights = await rightsOn(tx, who, chart);
      const hidden = includeHidden === true;
      if (hidden && !rights.viewsHidden) {
        throw invalid('query.includeHidden', 'include_hidden_not_allowed');
      }
      const own = rights.reads ? {} : { uploaderId: rights.me ?? who.scope.userId };
      const rows = await chartAttachments(tx, chart.id, { type, hidden, ...own });
      const allowed: ClinicalAction[] = [
        ...(rights.attaches ? (['attach'] as const) : []),
        ...(rights.viewsHidden ? (['view_hidden'] as const) : []),
      ];
      const answer: AttachmentList = {
        items: await this.views.of(tx, who, chart, rows, rights),
        hiddenCount: rights.viewsHidden ? await hiddenCount(tx, chart.id) : null,
        allowed,
      };
      return {
        answer,
        row: hidden
          ? recordHiddenRow(who, chart.id, requestId)
          : recordViewRow(who, chart.id, 'attachments', requestId),
      };
    });
  }

  attach(
    who: ClinicalWho,
    patientId: string,
    body: AttachRequest,
    requestId: string,
  ): Promise<AttachmentSummary> {
    const { tenantId, userId } = who.scope;
    const { commandId, ...sent } = body;
    const hash = this.hashes.of([patientId, sent]);
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      if (command) {
        const same =
          command.kind === 'attachment_add' &&
          command.userId === userId &&
          command.result.body === hash;
        if (!same) throw new ApiError(409, 'command_id_taken');
        const seen = await this.#seen(tx, who, await findAttachment(tx, command.targetId));
        return this.#asItIs(tx, who, seen, requestId);
      }
      // A file that waited on a device goes on for the kept chart, as its upload does.
      const chart = await heldAttachmentChart(tx, who, patientId);
      assertActive(chart);
      const me = await memberOfUser(tx, userId);
      if (me === null || !mayAttach(who, chart)) throw new ApiError(403, 'forbidden');
      this.#assertDate(body.paperDate);
      const rights = await rightsOn(tx, who, chart);
      const teeth = teethOf(rights, body.teeth) ?? [];
      const actor = this.#actor(who, requestId);
      const linked =
        typeof body.visitId === 'string'
          ? await namedVisit(tx, who, this.clock, chart.id, body.visitId)
          : body.visitId === null
            ? null
            : await visitInRoom(tx, who, this.clock, actor, chart.id);
      const use = { purpose: 'attachment', patientId: chart.id } as const;
      const file = await this.files.take(tx, who.scope, body.fileId, use);
      if (!file) throw new ApiError(404, 'file_not_found');
      const row = await insertAttachment(tx, actor, {
        patientId: chart.id,
        fileId: file.fileId,
        type: body.type,
        paperDate: body.paperDate,
        teeth,
        visitId: linked?.id ?? null,
        afterSigning: linked?.state === 'signed',
        uploaderMemberId: me,
      });
      await auditVisit(tx, actor, 'clinical.attachment_added', row.id, {
        patientId: chart.id,
        type: row.type,
        paperDate: row.paperDate,
        visitId: row.visitId,
        afterSigning: row.afterSigning,
        ...(teeth.length === 0 ? {} : { teethNamed: true }),
      });
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'attachment_add',
        targetId: row.id,
        result: { body: hash },
        userId,
      });
      await this.#signal(tx, row);
      return this.#view(tx, who, { row, chart, rights });
    });
  }

  /** «تعديل البيانات» (criterion 53). */
  change(
    who: ClinicalWho,
    id: string,
    body: ChangeAttachmentRequest,
    requestId: string,
  ): Promise<AttachmentSummary> {
    return this.tenants.run(who.scope, async (tx) => {
      const seen = await this.#held(tx, who, id);
      const { row, chart, rights } = seen;
      if (row.hiddenAt !== null) throw new NotFoundException();
      if (!mayCorrect(rights, row)) throw new ApiError(403, 'forbidden');
      if (row.version !== body.expectVersion) {
        const names = await namesByUser(tx, [row.updatedBy]);
        throw ApiError.stale({
          updatedAt: row.updatedAt.toISOString(),
          updatedByName: names.get(row.updatedBy) ?? null,
        });
      }
      const type = body.type ?? row.type;
      const paperDate = body.paperDate ?? row.paperDate;
      if (paperDate !== row.paperDate) this.#assertDate(paperDate);
      const visitId = await this.#visitAfter(tx, who, row, body.visitId);
      const teeth = teethOf(rights, body.teeth) ?? row.teeth;
      const sameTeeth = isDeepStrictEqual(teeth, row.teeth);
      const sameRest = type === row.type && paperDate === row.paperDate;
      if (sameRest && sameTeeth && visitId === row.visitId) {
        return this.#asItIs(tx, who, seen, requestId);
      }
      if (visitId !== row.visitId) await this.#assertLeaves(tx, rights, row);
      const linked =
        visitId === null || visitId === row.visitId
          ? null
          : await namedVisit(tx, who, this.clock, chart.id, visitId);
      const actor = this.#actor(who, requestId);
      const changed = await changeAttachment(tx, actor, id, {
        type,
        paperDate,
        teeth,
        visitId,
        afterSigning: visitId === row.visitId ? row.afterSigning : linked?.state === 'signed',
      });
      await auditVisit(tx, actor, 'clinical.attachment_changed', id, {
        patientId: chart.id,
        version: changed.version,
        ...(type === row.type ? {} : { typeBefore: row.type, type }),
        ...(paperDate === row.paperDate ? {} : { paperDateBefore: row.paperDate, paperDate }),
        // Which teeth is the chart's to say, never the audit's.
        ...(sameTeeth ? {} : { teethChanged: true }),
        ...(visitId === row.visitId ? {} : { visitIdBefore: row.visitId, visitId }),
        ...(changed.afterSigning === row.afterSigning
          ? {}
          : { afterSigningBefore: row.afterSigning, afterSigning: changed.afterSigning }),
      });
      await this.#signal(tx, changed, row.visitId);
      return this.#view(tx, who, { ...seen, row: changed });
    });
  }

  /** «أُرفق خطأً» (criteria 25, 54); again by who hid it, the same answer. */
  hide(
    who: ClinicalWho,
    id: string,
    { reason, note }: HideAttachmentRequest,
    requestId: string,
  ): Promise<AttachmentSummary> {
    return this.tenants.run(who.scope, async (tx) => {
      const seen = await this.#held(tx, who, id);
      const { row, chart, rights } = seen;
      if (row.hiddenAt !== null) return this.#asItIs(tx, who, seen, requestId);
      const actor = this.#actor(who, requestId);
      const may = mayHide(rights, row, actor.at);
      if (may === 'late') throw ApiError.hideWindowPassed();
      if (!may) throw new ApiError(403, 'forbidden');
      const hidden = await changeAttachment(tx, actor, id, {
        hiddenAt: actor.at,
        hiddenByMemberId: rights.me,
        hiddenReason: reason,
        hiddenNote: note ?? null,
      });
      // What leaves the chart leaves the patient too; a restore shows it to the clinic alone.
      const from = { ...actor, patientId: chart.id };
      await takeBack(tx, from, { attachmentId: id }, 'file_hidden');
      await auditVisit(tx, actor, 'clinical.attachment_hidden', id, {
        patientId: chart.id,
        version: hidden.version,
        reason,
      });
      await this.#signal(tx, hidden);
      return this.#view(tx, who, { ...seen, row: hidden });
    });
  }

  /** The owner's restore, and «تراجع» of who hid it. */
  restore(who: ClinicalWho, id: string, requestId: string): Promise<AttachmentSummary> {
    return this.tenants.run(who.scope, async (tx) => {
      const seen = await this.#held(tx, who, id);
      const { row, chart, rights } = seen;
      if (row.hiddenAt === null) return this.#asItIs(tx, who, seen, requestId);
      const actor = this.#actor(who, requestId);
      if (!mayRestore(rights, row, actor.at)) throw new ApiError(403, 'forbidden');
      // A visit signed while it was hidden was signed without it.
      const at = row.visitId === null ? null : (await lockVisit(tx, row.visitId))?.signedAt;
      const afterSigning = row.afterSigning || (at ? at >= row.hiddenAt : false);
      const shown = await changeAttachment(tx, actor, id, {
        afterSigning,
        hiddenAt: null,
        hiddenByMemberId: null,
        hiddenReason: null,
        hiddenNote: null,
      });
      await auditVisit(tx, actor, 'clinical.attachment_restored', id, {
        patientId: chart.id,
        version: shown.version,
        ...(afterSigning === row.afterSigning ? {} : { afterSigning }),
      });
      await this.#signal(tx, shown);
      return this.#view(tx, who, { ...seen, row: shown });
    });
  }

  /** The small picture, shown with the list whose read row covers it. */
  async thumbnail(who: ClinicalWho, id: string): Promise<FileBytes> {
    const fileId = await this.tenants.run(who.scope, async (tx) => {
      const { row } = await this.#openable(tx, who, id);
      return row.fileId;
    });
    return this.files.thumbnail(who.scope, fileId);
  }

  /** A link to the file: one opening, one audit row (criteria 24, 28). */
  link(who: ClinicalWho, id: string, requestId: string): Promise<FileLink> {
    return this.tenants.run(who.scope, async (tx) => {
      const { row, chart } = await this.#openable(tx, who, id);
      await writeView(tx, who, fileOpenedRow(who, chart.id, row.id, requestId));
      return this.files.link(who.scope, row.fileId);
    });
  }

  /** `row` for a member who sees it, or 404. */
  async #seen(tx: Tx, who: ClinicalWho, row: AttachmentRow | undefined): Promise<Seen> {
    if (!row) throw new NotFoundException();
    const chart = await attachmentChart(tx, who, row.patientId);
    const rights = await rightsOn(tx, who, chart);
    if (!sees(rights, row)) throw new NotFoundException();
    return { row, chart, rights };
  }

  /** The answer of a write with nothing to write, as it is now: a read (criterion 28). */
  async #asItIs(
    tx: Tx,
    who: ClinicalWho,
    seen: Seen,
    requestId: string,
  ): Promise<AttachmentSummary> {
    await writeView(tx, who, recordViewRow(who, seen.chart.id, 'attachments', requestId));
    return this.#view(tx, who, seen);
  }

  /** A file leaves a signed visit as it would be hidden from it (OD-249): not by its uploader late. */
  async #assertLeaves(tx: Tx, rights: AttachmentRights, row: AttachmentRow): Promise<void> {
    if (row.visitId === null) return;
    const signed = (await findVisit(tx, row.visitId))?.state === 'signed';
    if (signed && mayHide(rights, row, this.clock.now()) === 'late') {
      throw ApiError.hideWindowPassed();
    }
  }

  /** The same, locked for a write; 409 on an archived chart. */
  async #held(tx: Tx, who: ClinicalWho, id: string): Promise<Seen> {
    assertReaches(who);
    const seen = await this.#seen(tx, who, await lockAttachment(tx, id));
    assertActive(seen.chart);
    return seen;
  }

  /** One the member may open: a hidden one only as who may restore it does. */
  async #openable(tx: Tx, who: ClinicalWho, id: string): Promise<Seen> {
    const seen = await this.#seen(tx, who, await findAttachment(tx, id));
    if (seen.row.hiddenAt !== null && !seen.rights.viewsHidden) throw new NotFoundException();
    return seen;
  }

  /**
   * The visit after a change. A form filled from an answer that did not show the visit sends null:
   * that takes nothing off.
   */
  async #visitAfter(
    tx: Tx,
    who: ClinicalWho,
    { visitId }: AttachmentRow,
    asked: string | null | undefined,
  ): Promise<string | null> {
    if (asked === undefined) return visitId;
    if (asked === null && !(await shownVisits(tx, who, [visitId])).has(visitId ?? '')) {
      return visitId;
    }
    return asked;
  }

  /** The paper's date is not after today. */
  #assertDate(day: string): void {
    if (day > todayIn(DEFAULT_TIME_ZONE, this.clock)) {
      throw invalid('body.paperDate', 'paper_date_future');
    }
  }

  #actor({ scope }: ClinicalWho, requestId: string): Actor {
    return { tenantId: scope.tenantId, userId: scope.userId, requestId, at: this.clock.now() };
  }

  /** The chart's screens and those of the visit it is on and was on. */
  #signal(tx: Tx, row: AttachmentRow, before: string | null = null): Promise<void> {
    const visits = [row.visitId, before].filter((id): id is string => id !== null);
    return attachmentSignal(tx, row.tenantId, row.patientId, visits);
  }

  async #view(tx: Tx, who: ClinicalWho, { row, chart, rights }: Seen): Promise<AttachmentSummary> {
    const [view] = await this.views.of(tx, who, chart, [row], rights);
    if (!view) throw new Error('an attachment not shown');
    return view;
  }
}
