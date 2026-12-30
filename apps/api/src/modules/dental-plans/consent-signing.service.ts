// The patient's answer to a consent as the clinic records it (spec B-02c criteria 8 to 10; slice
// B-02-09): signed on the device in their hands, signed on paper with its photo, or refused. Each that
// was signed is a numbered document, and the picture of the signature is used in that one alone.
import { Inject, Injectable } from '@nestjs/common';
import {
  CONSENT_RULES,
  type Consent,
  type ConsentOnPaperRequest,
  type ConsentSigned,
  type ConsentSigner,
  type ConsentSignerInput,
  type RefuseConsentRequest,
  type SignConsentRequest,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { ApiError } from '../../platform/errors.ts';
import { memberNames } from '../billing/index.ts';
import {
  type ClinicalWho,
  DocumentPdfs,
  findAttachment,
  heldCommand,
  writableRecord,
} from '../clinical/index.ts';
import { type ClinicalChart, MemberLimit, signsFrom } from '../patients/index.ts';
import { holdConsent } from './consent-access.ts';
import { type HowSigned, issueConsent } from './consent-paper.ts';
import { changeConsent, consentOfHandOver, isPhotoTaken, keptConsent } from './consent-store.ts';
import { ConsentWrites, type ConsentWriting } from './consent-writes.ts';
import { invalid } from './plan-checks.ts';

const GUARDIANS: readonly (string | null)[] = ['father', 'mother', 'guardian'];

/** Who signs, or 400: a parent or guardian under 18; another person for an adult says why. */
export function signerOn(
  chart: Pick<ClinicalChart, 'birthDate'>,
  day: string,
  { name, relation, whyNotPatient }: ConsentSignerInput,
  at: string,
): ConsentSigner {
  if (day < signsFrom(chart)) {
    if (!GUARDIANS.includes(relation)) throw invalid(`${at}.relation`, 'guardian_needed');
    return { name, relation, whyNotPatient: null };
  }
  if (relation !== null && whyNotPatient === null) {
    throw invalid(`${at}.whyNotPatient`, 'guardian_needed');
  }
  return { name, relation, whyNotPatient: relation === null ? null : whyNotPatient };
}
const columnsOf = (signer: ConsentSigner | null) => ({
  signerName: signer?.name ?? null,
  signerRelation: signer?.relation ?? null,
  signerReason: signer?.whyNotPatient ?? null,
});

@Injectable()
export class ConsentSigning {
  readonly #limit: MemberLimit;

  constructor(
    @Inject(ConsentWrites) private readonly writes: ConsentWrites,
    @Inject(DocumentPdfs) private readonly pdfs: DocumentPdfs,
  ) {
    const limit = { max: CONSENT_RULES.writesPerMinute, windowMs: 60_000 };
    this.#limit = new MemberLimit(limit, writes.clock);
  }

  /** «موقّعة على الورق»: a photo of the paper stands for the signature. */
  async onPaper(
    who: ClinicalWho,
    id: string,
    body: ConsentOnPaperRequest,
    requestId: string,
  ): Promise<Consent> {
    this.#take(who);
    const asked = { who, id, requestId, action: 'attach_paper', body } as const;
    const consent = await this.writes.change(asked, {
      act: async (w) => {
        const { tx, at, today, me, chart, kept } = w;
        const { signedOn, attachmentId } = body;
        if (signedOn > today) throw invalid('body.signedOn', 'future_date');
        const signer = body.signer && signerOn(chart, signedOn, body.signer, 'body.signer');
        const photo = await findAttachment(tx, attachmentId);
        if (photo?.patientId !== chart.id || photo.hiddenAt !== null) {
          throw invalid('body.attachmentId', 'photo_missing');
        }
        if (await isPhotoTaken(tx, attachmentId)) {
          throw invalid('body.attachmentId', 'photo_used');
        }
        const how: HowSigned = {
          ...{ how: 'paper', signedBy: signer, signedAt: null, signedOn },
          ...{ presentName: null, reason: null },
        };
        const { documentId } = await issueConsent(w, this.writes, how, null);
        const row = await changeConsent(tx, kept.row, at, {
          ...{ state: 'on_paper', signedAt: at, signedOn, presentMemberId: me },
          ...{ photoId: attachmentId, documentId, ...columnsOf(signer) },
        });
        await this.writes.audit(w, row, 'dental.consent_signed', { how: 'paper', documentId });
      },
    });
    this.pdfs.nudge(who.scope);
    return consent;
  }

  /** «رفض المريض»; signed by them or not, it covers nothing and is told at the treatment. */
  async refuse(
    who: ClinicalWho,
    id: string,
    body: RefuseConsentRequest,
    requestId: string,
  ): Promise<Consent> {
    this.#take(who);
    const asked = { who, id, requestId, action: 'refuse', body } as const;
    const { signature, signer: said, on } = body;
    const refused = async (w: ConsentWriting, fileId: string | null) => {
      const { tx, at, me, chart, kept } = w;
      const signer = said && signerOn(chart, on, said, 'body.signer');
      let documentId: string | null = null;
      if (fileId !== null) {
        const how: HowSigned = {
          ...{ how: 'refused', signedBy: signer, signedAt: at.toISOString(), signedOn: on },
          ...{ presentName: await this.#nameOf(tx, me), reason: body.reason },
        };
        documentId = (await issueConsent(w, this.writes, how, fileId)).documentId;
      }
      const row = await changeConsent(tx, kept.row, at, {
        ...{ state: 'refused', saidOn: on, saidAt: at, saidBy: who.scope.userId },
        ...{ saidReason: body.reason, documentId, signatureFileId: fileId },
        ...{ presentMemberId: me, ...columnsOf(signer) },
      });
      const isSigned = fileId !== null;
      await this.writes.audit(w, row, 'dental.consent_refused', { signed: isSigned, documentId });
    };
    const check = ({ today, chart }: ConsentWriting) => {
      if (on > today) throw invalid('body.on', 'future_date');
      if (said) signerOn(chart, on, said, 'body.signer');
    };
    if (signature === null) {
      return this.writes.change(asked, {
        act: (w) => {
          check(w);
          return refused(w, null);
        },
      });
    }
    const consent = await this.writes.signed(asked, signature, 'body.signature', {
      ...{ check, act: refused },
    });
    this.pdfs.nudge(who.scope);
    return consent;
  }

  /**
   * On the device in the patient's hands: `handOverId` is what the locked session holds, and says which
   * consent it is. The same command again answers its number.
   */
  async sign(
    who: ClinicalWho,
    handOverId: string,
    body: SignConsentRequest,
    requestId: string,
  ): Promise<ConsentSigned> {
    this.#take(who);
    const { tenants } = this.writes;
    const hash = this.writes.hashOf(['sign', { ...body, commandId: undefined }]);
    const asked = { who, handOverId, body, requestId, hash };
    const before = () => tenants.run(who.scope, (tx) => this.#signIn(tx, asked, null));
    const known = await before();
    if (known) return known;
    const now: { made: ConsentSigned | null } = { made: null };
    await this.writes.withSignature(who, body.signature, 'body.signature', async (tx, fileId) => {
      const { tenantId } = who.scope;
      if (await heldCommand(tx, tenantId, body.commandId)) return false;
      now.made = await this.#signIn(tx, asked, fileId);
      return now.made !== null;
    });
    const done = now.made ?? (await before());
    if (!done) throw new Error('a signature neither made nor found');
    this.pdfs.nudge(who.scope);
    return done;
  }

  /** Its number when the command is signed already; null, with nothing written, without a picture. */
  async #signIn(
    tx: Tx,
    {
      who,
      handOverId,
      body,
      requestId,
      hash,
    }: {
      readonly who: ClinicalWho;
      readonly handOverId: string;
      readonly body: SignConsentRequest;
      readonly requestId: string;
      readonly hash: string;
    },
    fileId: string | null,
  ): Promise<ConsentSigned | null> {
    const command = await heldCommand(tx, who.scope.tenantId, body.commandId);
    const found = await consentOfHandOver(tx, handOverId);
    if (!found) throw new ApiError(409, 'not_with_patient');
    await holdConsent(tx, found.id);
    const chart = await writableRecord(tx, who, found.patientId);
    const kept = await keptConsent(tx, found.id);
    const { row, number } = kept;
    if (command) this.writes.assertSame(who, command, hash, row.id);
    if (row.state === 'signed' && number !== null && row.signedAt !== null) {
      if (command) return { number, signedAt: row.signedAt.toISOString() };
      const error = new ApiError(409, 'already_signed');
      error.figures = { consentNumber: number };
      throw error;
    }
    // Taken elsewhere meanwhile: handed over again, refused, signed on paper or cancelled.
    if (row.state !== 'with_patient' || row.handOverId !== handOverId || command) {
      throw new ApiError(409, 'not_with_patient');
    }
    const at = this.writes.clock.now();
    const today = await this.writes.today(tx, row.branchId);
    const { name, relation, whyNotPatient } = body;
    const signer = signerOn(chart, today, { name, relation, whyNotPatient }, 'body');
    if (fileId === null) return null;
    const { presentMemberId } = row;
    if (presentMemberId === null) throw new Error('a device handed over by nobody');
    const signedAt = at.toISOString();
    const how: HowSigned = {
      ...{ how: 'screen', signedBy: signer, signedAt, signedOn: today, reason: null },
      presentName: await this.#nameOf(tx, presentMemberId),
    };
    const w = { tx, who, at, requestId, chart, kept };
    const issued = await issueConsent(w, this.writes, how, fileId);
    const { documentId } = issued;
    const now = await changeConsent(tx, row, at, {
      ...{ state: 'signed', signedAt: at, signedOn: today, signatureFileId: fileId, documentId },
      ...{ leftAt: null, ...columnsOf(signer) },
    });
    await this.writes.audit(w, now, 'dental.consent_signed', { how: 'screen', documentId });
    await this.writes.keep(tx, who, body.commandId, row.id, hash);
    return { number: issued.number, signedAt };
  }

  #take(who: ClinicalWho): void {
    if (!this.#limit.take(who.scope)) throw new ApiError(429, 'rate_limited');
  }
  async #nameOf(tx: Tx, memberId: string): Promise<string | null> {
    return (await memberNames(tx, [memberId])).get(memberId) ?? null;
  }
}
