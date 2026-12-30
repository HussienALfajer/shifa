// The page the patient holds (spec B-02c criteria 6 to 8; slice B-02-09). The locked session names the
// hand-over, the hand-over names the consent, and nothing else of the clinic is read or answered here.
// The device goes back with the password of the member who is signed in on it, whatever became of the
// consent and of the clinic meanwhile.
import { Inject, Injectable } from '@nestjs/common';
import type {
  ConsentPage,
  ConsentSigned,
  DeviceReturned,
  SignConsentRequest,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { handOverScope, type Principal } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import type { RequestMeta } from '../../platform/request-meta.ts';
import { memberNames, userNames } from '../billing/index.ts';
import {
  auditedReads,
  auditVisit,
  type ClinicalWho,
  consentsViewRow,
  DocumentPictures,
  visibleRecord,
} from '../clinical/index.ts';
import { PatientLock } from '../identity/index.ts';
import { signsFrom } from '../patients/index.ts';
import { letterheadOf } from '../print/index.ts';
import { holdConsent } from './consent-access.ts';
import { ConsentSigning } from './consent-signing.service.ts';
import { changeConsent, consentOfHandOver, keptConsent } from './consent-store.ts';
import { treatmentsIn, wordsIn } from './consent-views.ts';
import { ConsentWrites } from './consent-writes.ts';

/** What the session of this request holds, or 409: it is not with a patient. */
function handOverOf({ withPatient }: Principal): string {
  if (withPatient === undefined) throw new ApiError(409, 'not_with_patient');
  return withPatient;
}

@Injectable()
export class ConsentPageService {
  constructor(
    @Inject(ConsentWrites) private readonly writes: ConsentWrites,
    @Inject(ConsentSigning) private readonly signing: ConsentSigning,
    @Inject(PatientLock) private readonly lock: PatientLock,
    @Inject(DocumentPictures) private readonly pictures: DocumentPictures,
  ) {}

  /** What it says now: the text to read, that it was signed, or that there is nothing to sign. */
  async page(who: ClinicalWho, requestId: string): Promise<ConsentPage> {
    const handOverId = handOverOf(who.principal);
    const { tenants, files } = this.writes;
    const { page, logo } = await auditedReads(tenants, who, async (tx) => {
      const found = await consentOfHandOver(tx, handOverId);
      if (!found) return this.#gone(tx, who);
      const chart = await visibleRecord(tx, who, found.patientId);
      const kept = await keptConsent(tx, found.id);
      const { row, number } = kept;
      const { tenantId, branchId, state, dentistMemberId } = row;
      const today = await this.writes.today(tx, branchId);
      const clinic = await letterheadOf(tx, { tenantId, branchId }, files);
      const { userId } = who.scope;
      const memberName = (await userNames(tx, [userId])).get(userId) ?? '';
      const text = state === 'with_patient' ? wordsIn(row) : null;
      const content = text && {
        ...{
          patientName: chart.displayName,
          minor: today < signsFrom(chart),
          text,
          line: row.line,
        },
        dentistName: (await memberNames(tx, [dentistMemberId])).get(dentistMemberId) ?? '',
        items: treatmentsIn(kept),
      };
      const isSigned = state === 'signed';
      const waits = content !== null && row.leftAt === null;
      const answer = {
        ...{ clinicName: clinic.name, memberName, content },
        state: isSigned
          ? ('signed' as const)
          : waits
            ? ('with_patient' as const)
            : ('left' as const),
        number: isSigned ? number : null,
        signedAt: isSigned ? (row.signedAt?.toISOString() ?? null) : null,
      };
      return {
        answer: { page: answer, logo: clinic.logo },
        rows: [consentsViewRow(who, chart.id, requestId, row.id, 'consent_page')],
      };
    });
    const images =
      logo &&
      (await this.pictures.forScreen(who.scope, {
        ...{ logo: { fileId: logo.fileId, clean: false }, signature: null, stamp: null },
      }));
    return { ...page, logo: images?.logo ?? null };
  }

  /**
   * The consent was handed over again on another device, or was taken from here: this one is still locked,
   * and says that there is nothing to sign, with the way back for the member. No chart is read.
   */
  async #gone(tx: Tx, who: ClinicalWho) {
    const { tenantId, branchId, userId } = who.scope;
    const clinic =
      branchId === null ? null : await letterheadOf(tx, { tenantId, branchId }, this.writes.files);
    const memberName = (await userNames(tx, [userId])).get(userId) ?? '';
    const page = {
      ...{ clinicName: clinic?.name ?? '', memberName, content: null },
      ...{ state: 'left' as const, number: null, signedAt: null },
    };
    return { answer: { page, logo: clinic?.logo ?? null }, rows: [] };
  }

  sign(who: ClinicalWho, body: SignConsentRequest, requestId: string): Promise<ConsentSigned> {
    return this.signing.sign(who, handOverOf(who.principal), body, requestId);
  }

  /** «لا أريد التوقيع الآن»: the session stays locked, and it can still be signed. */
  leave(who: ClinicalWho): Promise<void> {
    const handOverId = handOverOf(who.principal);
    return this.writes.tenants.run(who.scope, async (tx) => {
      const found = await consentOfHandOver(tx, handOverId);
      if (!found) throw new ApiError(409, 'not_with_patient');
      const row = await holdConsent(tx, found.id);
      if (row.state !== 'with_patient' || row.handOverId !== handOverId || row.leftAt) return;
      const at = this.writes.clock.now();
      await changeConsent(tx, row, at, { leftAt: at });
    });
  }

  /**
   * The password of the signed-in member opens the session again; one still waiting is a draft from
   * then on. In a clinic suspended meanwhile the session opens all the same.
   */
  async takeBack(
    principal: Principal,
    password: string,
    { requestId, ip }: Pick<RequestMeta, 'requestId' | 'ip'>,
  ): Promise<DeviceReturned> {
    const handOverId = handOverOf(principal);
    await this.lock.prove(principal, password, { requestId, ip });
    const scope = handOverScope(principal);
    const back =
      scope &&
      (await this.writes.tenants.run(scope, async (tx) => {
        const found = await consentOfHandOver(tx, handOverId);
        if (!found) return null;
        const row = await holdConsent(tx, found.id);
        if (row.handOverId !== handOverId) return null;
        const at = this.writes.clock.now();
        const { id: consentId, patientId, kind } = row;
        const waits = row.state === 'with_patient';
        const { version } = waits
          ? await changeConsent(tx, row, at, { state: 'draft', leftAt: null })
          : row;
        const { tenantId, userId } = scope;
        const actor = { tenantId, userId, requestId, at };
        const data = { patientId, kind, version, state: row.state };
        await auditVisit(tx, actor, 'dental.consent_returned', consentId, data);
        return { consentId, patientId };
      }));
    await this.lock.unlock(principal, handOverId);
    return back ?? { consentId: null, patientId: null };
  }
}
