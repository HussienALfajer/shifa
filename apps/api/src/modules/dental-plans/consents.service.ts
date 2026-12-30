// A consent from its start to its end (spec B-02c criteria 4 to 7, 10, 14; slice B-02-09): started with
// a text, treatments and teeth that are frozen from then on, handed to the patient on this very device,
// withdrawn by the patient, or cancelled by its own dentist. Signing is consent-signing.service.ts.
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type {
  CancelConsentRequest,
  Consent,
  ConsentOffer,
  ConsentWriteRequest,
  StartConsentRequest,
  WithdrawConsentRequest,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { z } from 'zod';
import { ApiError } from '../../platform/errors.ts';
import {
  auditVisit,
  type ClinicalWho,
  cancelDocument,
  consentsViewRow,
  heldCommand,
  takeBack,
  visibleRecord,
  writableRecord,
  writeView,
} from '../clinical/index.ts';
import { PatientLock } from '../identity/index.ts';
import { holdMouth } from '../patients/index.ts';
import { MemberConnections, signal } from '../realtime/index.ts';
import { startsConsentsIn } from './consent-access.ts';
import { chosenOf, fitsOf } from './consent-needs.ts';
import { ConsentsNow } from './consent-standing.ts';
import { changeConsent, findConsent, insertConsent, keptConsent } from './consent-store.ts';
import { ConsentTexts, type OfferedText } from './consent-texts.ts';
import { consentOne } from './consent-views.ts';
import { ConsentWrites, type ConsentWriting } from './consent-writes.ts';
import { planMember } from './plan-access.ts';
import { conflict, invalid } from './plan-checks.ts';
import { ChartPlans } from './plan-state.ts';

/** A document's own note of why it was cancelled is shorter. */
const NOTE_MAX = 200;

@Injectable()
export class ConsentsService {
  constructor(
    @Inject(ConsentWrites) private readonly writes: ConsentWrites,
    @Inject(ConsentTexts) private readonly texts: ConsentTexts,
    @Inject(PatientLock) private readonly lock: PatientLock,
    @Inject(MemberConnections) private readonly connections: MemberConnections,
  ) {}

  start(
    who: ClinicalWho,
    patientId: string,
    { commandId, ...body }: StartConsentRequest,
    requestId: string,
  ): Promise<Consent> {
    const { writes } = this;
    const { tenantId, userId, branchId } = who.scope;
    const hash = writes.hashOf(['start', patientId, body]);
    return writes.tenants.run(who.scope, async (tx) => {
      const at = writes.clock.now();
      const member = await planMember(tx, who, at);
      const command = await heldCommand(tx, tenantId, commandId);
      if (command) {
        writes.assertSame(who, command, hash, null);
        const made = await findConsent(tx, command.targetId);
        if (!made) throw new Error('a consent started and not found');
        const chart = await visibleRecord(tx, who, made.patientId);
        await writeView(tx, who, consentsViewRow(who, chart.id, requestId, made.id));
        return consentOne(tx, member, chart, await keptConsent(tx, made.id));
      }
      const chart = await writableRecord(tx, who, patientId);
      const { dentist } = member;
      if (dentist === null || branchId === null || !startsConsentsIn(member, branchId)) {
        throw new ApiError(403, 'forbidden');
      }
      await holdMouth(tx, chart.id);
      const all = await ChartPlans.read(tx, writes.clock, chart);
      const now = await ConsentsNow.read(tx, chart, all.records);
      const { kind, line, ownPaper } = body;
      const { chosen, missing } = chosenOf(all, now, fitsOf(await all.branch(branchId)), body);
      if (missing.itemIds.length + missing.recordIds.length > 0) {
        throw conflict('record_changed', missing);
      }
      if (kind !== 'general' && chosen.some((t) => t.kind !== kind)) {
        throw invalid('body.kind', 'one_kind');
      }
      const text = ownPaper ? null : await this.#text(tx, who, kind);
      const id = await insertConsent(
        tx,
        {
          ...{ tenantId, patientId: chart.id, branchId, dentistMemberId: dentist, kind, line },
          ...{ words: text?.words ?? null, textId: text?.textId ?? null },
          ...{ createdBy: userId, createdAt: at, updatedAt: at },
        },
        chosen.map(({ recordIds, teeth, ...t }, position) => ({
          ...{ ...t, position, recordIds: [...recordIds], teeth: [...teeth] },
        })),
      );
      await writes.keep(tx, who, commandId, id, hash);
      const row = { id, kind, version: 1 };
      await writes.audit({ tx, who, at, requestId, chart }, row, 'dental.consent_started', {
        treatments: chosen.length,
        source: text?.words.source ?? 'paper',
        ...(text && { textVersion: text.words.version }),
      });
      return consentOne(tx, member, chart, await keptConsent(tx, id));
    });
  }

  /** The text it says, or 409 with what there is instead (criterion 4). */
  async #text(tx: Tx, who: ClinicalWho, kind: StartConsentRequest['kind']): Promise<OfferedText> {
    const offered = await this.texts.offered(tx);
    const text = offered.get(kind);
    if (text) return text;
    const consentOffers: z.infer<typeof ConsentOffer>[] = [
      ...(offered.has('general') ? (['general'] as const) : []),
      'paper',
      ...((await this.texts.mayWrite(tx, who)) ? (['write'] as const) : []),
    ];
    const error = new ApiError(409, 'no_text');
    error.figures = { consentOffers };
    throw error;
  }

  /**
   * The device goes to the patient: the session is locked before the answer leaves, by a hand-over of
   * its own, so an earlier one of the same consent shows nothing any more.
   */
  async handOver(
    who: ClinicalWho,
    id: string,
    body: ConsentWriteRequest,
    requestId: string,
  ): Promise<void> {
    let member: string | null = null;
    const asked = { who, id, requestId, action: 'hand_over', body } as const;
    await this.writes.change(asked, {
      act: async (w) => {
        const { tx, at, me, kept } = w;
        const handOverId = randomUUID();
        const row = await changeConsent(tx, kept.row, at, {
          ...{ state: 'with_patient', handOverId, leftAt: null, presentMemberId: me },
        });
        await this.writes.audit(w, row, 'dental.consent_handed_over');
        // Last, and by another connection: whatever fails before leaves the session as it was.
        await this.lock.lock(who.principal, handOverId, at);
        member = me;
      },
    });
    if (member !== null) await this.connections.handedOver(member);
  }

  withdraw(
    who: ClinicalWho,
    id: string,
    body: WithdrawConsentRequest,
    requestId: string,
  ): Promise<Consent> {
    const asked = { who, id, requestId, action: 'withdraw', body } as const;
    return this.writes.change(asked, {
      act: async (w) => {
        const { tx, at, today, kept } = w;
        const { on: saidOn, reason: saidReason } = body;
        if (saidOn > today) throw invalid('body.on', 'future_date');
        if (kept.row.signedOn !== null && saidOn < kept.row.signedOn) {
          throw invalid('body.on', 'range');
        }
        const row = await changeConsent(tx, kept.row, at, {
          ...{ state: 'withdrawn', saidOn, saidAt: at, saidBy: who.scope.userId, saidReason },
        });
        const { documentId } = row;
        await this.writes.audit(w, row, 'dental.consent_withdrawn', { documentId });
        await this.#papersChanged(w);
      },
    });
  }

  /** Made by mistake: it covers nothing, and its paper says «ملغاة» and leaves the patient's app. */
  cancel(
    who: ClinicalWho,
    id: string,
    { reason, ...write }: CancelConsentRequest,
    requestId: string,
  ): Promise<Consent> {
    const body = { ...write, reason };
    const asked = { who, id, requestId, action: 'cancel', body } as const;
    return this.writes.change(asked, {
      act: async (w) => {
        const { tx, at, today, kept, chart } = w;
        const { tenantId, userId } = who.scope;
        const row = await changeConsent(tx, kept.row, at, {
          ...{ state: 'cancelled', cancelledOn: today, cancelledAt: at },
          ...{ cancelledBy: userId, cancelReason: reason },
        });
        const { documentId } = row;
        await this.writes.audit(w, row, 'dental.consent_cancelled', { documentId });
        if (documentId === null) return;
        const actor = { tenantId, userId, requestId, at };
        const paper = await cancelDocument(tx, actor, documentId, {
          reasonKey: 'other',
          note: [...reason].slice(0, NOTE_MAX).join('').trim(),
        });
        await auditVisit(tx, actor, 'clinical.document_cancelled', documentId, {
          ...{ patientId: chart.id, visitId: null, version: paper.version, reasonKey: 'other' },
          ...{ replace: false, endedMedications: 0 },
        });
        await takeBack(tx, { ...actor, patientId: chart.id }, { documentId }, 'consent_cancelled');
        await this.#papersChanged(w);
      },
    });
  }

  async #papersChanged({ tx, who, kept }: ConsentWriting): Promise<void> {
    const { branchId } = kept.row;
    await signal(tx, who.scope.tenantId, branchId, { kind: 'clinical.documents', branchId });
  }
}
