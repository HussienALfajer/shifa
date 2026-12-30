// «طباعة المخطط» (spec B-01b criterion 6; slice B-01-06): the mouth of a day looked at as the paper it
// will be, then issued as a numbered document of the kind `dental_chart`, printed and cancelled like
// any other. It is the dentist's whole view, an open draft included: it is printed before signing.
// What is frozen is the copy itself, so nothing recorded or reworded later changes the paper.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  DOCUMENT_PRINT_RULES,
  type Frozen,
  type IssuedDocument,
  type IssueTeethRequest,
  MouthCopy,
  PRESCRIPTION_RULES,
  type PreviewTeethRequest,
  type SigningChoice,
  type TeethPreview,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { type Mouth, mouthCopy, mouthOn } from '@shifa/dental-chart';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { StoredFiles } from '../files/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { type ClinicalChart, holdChart, holdMouth, MemberLimit } from '../patients/index.ts';
import type { Signer } from '../print/index.ts';
import { signal } from '../realtime/index.ts';
import { appointmentBranch, memberOfUser, todayIn } from '../scheduling/index.ts';
import { assertActive } from './attachment-views.ts';
import { auditedRead, mouthViewRow, visibleRecord } from './chart-access.ts';
import { paperFrame, writeDocument } from './document-issue.ts';
import { DocumentPictures, picturesNow } from './document-paper.ts';
import { DocumentPdfs } from './document-pdfs.ts';
import { findDocument } from './documents-store.ts';
import { releasedDocument } from './release-views.ts';
import { printsMouth } from './teeth-access.ts';
import { ageOn, assertSeen, assertSettled, mouthOfChart, versionsIn } from './teeth-mouth.ts';
import { listenerOf } from './teeth-release.service.ts';
import type { ClinicalWho } from './visit-access.ts';
import { auditVisit, heldCommand, keepCommand } from './visit-store.ts';

/** The print template a mouth is issued under. */
const MOUTH_PAGE = { url: 'shifa:print/dental-chart', version: 1 } as const;

interface Asked {
  readonly day: string;
  readonly branchId: string;
  /** Undefined: the dentist's own default. */
  readonly signing?: SigningChoice;
}
interface Made {
  readonly frozen: Frozen;
  readonly signer: Signer;
  readonly timeZone: string;
  /** As it is now, whichever day is printed. */
  readonly mouth: Mouth;
}

@Injectable()
export class TeethPrintService {
  readonly #issues: MemberLimit;
  readonly #reads: MemberLimit;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(StoredFiles) readonly files: StoredFiles,
    @Inject(DocumentPictures) private readonly pictures: DocumentPictures,
    @Inject(DocumentPdfs) private readonly pdfs: DocumentPdfs,
  ) {
    const windowMs = 60_000;
    this.#issues = new MemberLimit({ max: PRESCRIPTION_RULES.issuesPerMinute, windowMs }, clock);
    this.#reads = new MemberLimit({ max: DOCUMENT_PRINT_RULES.readsPerMinute, windowMs }, clock);
  }

  async preview(
    who: ClinicalWho,
    patientId: string,
    asked: PreviewTeethRequest,
    requestId: string,
  ): Promise<TeethPreview> {
    if (!this.#reads.take(who.scope)) throw new ApiError(429, 'rate_limited');
    const { answer, wanted } = await auditedRead(this.tenants, who, async (tx) => {
      const me = await this.#printer(tx, who, asked.branchId);
      const chart = await visibleRecord(tx, who, patientId);
      assertActive(chart);
      const { frozen, signer, timeZone, mouth } = await this.#page(tx, who, me, chart, asked);
      const answer = {
        page: { ...frozen, number: null, replacesNumber: null, mark: null, timeZone },
        signing: { default: signer.signing, imageAvailable: signer.signature !== null },
        versions: versionsIn(mouth),
      };
      return {
        answer: { answer, wanted: picturesNow(frozen, signer) },
        row: mouthViewRow(who, chart.id, null, requestId),
      };
    });
    return { ...answer, images: await this.pictures.forScreen(who.scope, wanted) };
  }

  /** The PDF kept with it is made after the answer. */
  async issue(
    who: ClinicalWho,
    patientId: string,
    { commandId, versions, ...asked }: IssueTeethRequest,
    requestId: string,
  ): Promise<IssuedDocument> {
    if (!this.#issues.take(who.scope)) throw new ApiError(429, 'rate_limited');
    const { tenantId, userId } = who.scope;
    const hash = this.hashes.of([patientId, asked.day, asked.branchId, asked.signing, versions]);
    const issued = await this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      const me = await this.#printer(tx, who, asked.branchId);
      // The chart, its mouth, then the number: as a merge and a write of the chart take them.
      await holdChart(tx, patientId);
      const chart = await visibleRecord(tx, who, patientId);
      if (command) {
        const same =
          command.kind === 'teeth_issue' &&
          command.userId === userId &&
          command.result.body === hash;
        const before = same ? await findDocument(tx, command.targetId) : undefined;
        if (!before) throw new ApiError(409, 'command_id_taken');
        return releasedDocument(tx, who, me, before, chart.state);
      }
      assertActive(chart);
      await holdMouth(tx, chart.id);
      const { frozen, signer, mouth } = await this.#page(tx, who, me, chart, asked);
      assertSeen(mouth, versions);
      const { branchId } = asked;
      const actor = { tenantId, userId, requestId, at: this.clock.now() };
      const id = await writeDocument(
        tx,
        actor,
        { frozen, signer },
        {
          patientId: chart.id,
          visitId: null,
          branchId,
          doctorMemberId: me,
          replacesDocumentId: null,
        },
      );
      await auditVisit(tx, actor, 'clinical.document_issued', id, {
        patientId: chart.id,
        visitId: null,
        kind: frozen.kind,
        day: asked.day,
        signing: frozen.signing,
        layoutVersion: frozen.layoutVersion,
      });
      await signal(tx, tenantId, branchId, { kind: 'clinical.documents', branchId });
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'teeth_issue',
        targetId: id,
        result: { body: hash },
        userId,
      });
      const document = await findDocument(tx, id);
      if (!document) throw new Error('a mouth issued and not found');
      return releasedDocument(tx, who, me, document, chart.state);
    });
    this.pdfs.nudge(who.scope);
    return issued;
  }

  async #printer(tx: Tx, who: ClinicalWho, branchId: string): Promise<string> {
    const me = await memberOfUser(tx, who.scope.userId);
    if (me === null || !(await printsMouth(tx, who, me, branchId))) {
      throw new ApiError(403, 'forbidden');
    }
    return me;
  }

  /** The paper as it would be issued now. */
  async #page(
    tx: Tx,
    who: ClinicalWho,
    me: string,
    chart: ClinicalChart,
    { day, branchId, signing }: Asked,
  ): Promise<Made> {
    const branch = await appointmentBranch(tx, branchId);
    if (!branch) throw new NotFoundException();
    const { timeZone } = branch;
    const today = todayIn(timeZone, this.clock);
    if (day > today) {
      throw new RequestValidationError([
        { path: 'body.day', code: 'custom', reason: 'future_date' },
      ]);
    }
    const { mouth } = await mouthOfChart(tx, chart, today);
    assertSettled(mouth);
    const { tenantId } = who.scope;
    const { signer, frame } = await paperFrame(
      tx,
      this,
      { tenantId, branchId, doctorMemberId: me, chart },
      { kind: 'report', signing },
    );
    const head = {
      takenOn: day,
      doctorName: frame.doctor.name,
      clinicName: frame.clinic.name,
      to: listenerOf(chart, today),
    };
    return {
      signer,
      timeZone,
      mouth,
      frozen: {
        kind: 'dental_chart',
        ...frame,
        content: { lines: [], advice: null },
        report: null,
        mouth: MouthCopy.parse(mouthCopy(mouthOn(mouth, day, ageOn(chart, day)), head)),
        offer: null,
        consent: null,
        diagnosis: null,
        customFields: [],
        template: { ...MOUTH_PAGE },
      },
    };
  }
}
