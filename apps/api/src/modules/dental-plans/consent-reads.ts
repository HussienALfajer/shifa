// The consents of a chart as the clinical side reads them (spec B-02c criteria 5, 10; slice B-02-09),
// and the page printed to be signed by hand. One `dental.chart_viewed` row a read.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type Consent,
  type ConsentPrint,
  DOCUMENT_PRINT_RULES,
  type PatientConsents,
} from '@shifa/contracts';
import { ApiError } from '../../platform/errors.ts';
import {
  auditedRead,
  type ClinicalWho,
  consentsViewRow,
  DocumentPictures,
  keptRecord,
  mayRead,
  picturesNow,
  visibleRecord,
} from '../clinical/index.ts';
import { MemberLimit } from '../patients/index.ts';
import { appointmentBranch, DEFAULT_TIME_ZONE, todayIn } from '../scheduling/index.ts';
import { mayOn, startsConsentsIn, takes } from './consent-access.ts';
import { fitsOf, needsOf } from './consent-needs.ts';
import { BLANK, consentFrozen } from './consent-paper.ts';
import { ConsentsNow } from './consent-standing.ts';
import { findConsent, keptConsent } from './consent-store.ts';
import { ConsentTexts } from './consent-texts.ts';
import { consentOne, consentViews } from './consent-views.ts';
import { ConsentWrites } from './consent-writes.ts';
import { planMember } from './plan-access.ts';
import { ChartPlans } from './plan-state.ts';

@Injectable()
export class ConsentReads {
  readonly #prints: MemberLimit;

  constructor(
    @Inject(ConsentWrites) private readonly writes: ConsentWrites,
    @Inject(ConsentTexts) private readonly texts: ConsentTexts,
    @Inject(DocumentPictures) private readonly pictures: DocumentPictures,
  ) {
    const limit = { max: DOCUMENT_PRINT_RULES.readsPerMinute, windowMs: 60_000 };
    this.#prints = new MemberLimit(limit, writes.clock);
  }

  patient(who: ClinicalWho, patientId: string, requestId: string): Promise<PatientConsents> {
    const { tenants, clock } = this.writes;
    return auditedRead(tenants, who, async (tx) => {
      const chart = await keptRecord(tx, who, patientId);
      const member = await planMember(tx, who, clock.now());
      const all = await ChartPlans.read(tx, clock, chart);
      const now = await ConsentsNow.read(tx, chart, all.records);
      const { branchId } = who.scope;
      const branch = branchId === null ? null : await all.branch(branchId);
      const today = branch?.today ?? todayIn(DEFAULT_TIME_ZONE, clock);
      return {
        answer: {
          needs: needsOf(all, now, fitsOf(branch), today),
          // Of the branches they read, as the papers and the timeline.
          consents: await consentViews(
            tx,
            member,
            chart,
            now.all.filter((c) => mayRead(who, c.row.branchId)),
          ),
          kinds: [...(await this.texts.offered(tx)).keys()],
          mayStart:
            chart.state === 'active' && branchId !== null && startsConsentsIn(member, branchId),
          mayWriteTexts: await this.texts.mayWrite(tx, who),
        },
        row: consentsViewRow(who, chart.id, requestId),
      };
    });
  }

  one(who: ClinicalWho, id: string, requestId: string): Promise<Consent> {
    const { tenants, clock } = this.writes;
    return auditedRead(tenants, who, async (tx) => {
      const row = await findConsent(tx, id);
      if (!row || !mayRead(who, row.branchId)) throw new NotFoundException();
      const chart = await visibleRecord(tx, who, row.patientId);
      const member = await planMember(tx, who, clock.now());
      return {
        answer: await consentOne(tx, member, chart, await keptConsent(tx, id)),
        row: consentsViewRow(who, chart.id, requestId, id),
      };
    });
  }

  /** The page with empty lines; it has no number, and changes nothing of the consent. */
  async print(who: ClinicalWho, id: string, requestId: string): Promise<ConsentPrint> {
    if (!this.#prints.take(who.scope)) throw new ApiError(429, 'rate_limited');
    const { tenants, clock, files } = this.writes;
    const { page, wanted } = await tenants.run(who.scope, async (tx) => {
      const at = clock.now();
      const row = await findConsent(tx, id);
      if (!row || !mayRead(who, row.branchId)) throw new NotFoundException();
      const chart = await visibleRecord(tx, who, row.patientId);
      const member = await planMember(tx, who, at);
      if (!mayOn(member, row, 'print')) throw new ApiError(403, 'forbidden');
      if (chart.state !== 'active') throw new ApiError(409, 'patient_archived');
      if (!takes(row, 'print')) throw new ApiError(409, 'stale');
      const kept = await keptConsent(tx, id);
      const { frozen, signer } = await consentFrozen(tx, { clock, files }, { kept, chart }, BLANK);
      const branch = await appointmentBranch(tx, row.branchId);
      if (!branch) throw new Error('a consent without its branch');
      await this.writes.audit({ tx, who, at, requestId, chart }, row, 'dental.consent_printed');
      const { timeZone } = branch;
      return {
        page: { ...frozen, number: null, replacesNumber: null, mark: null, timeZone },
        wanted: picturesNow(frozen, signer),
      };
    });
    return { page, images: await this.pictures.forScreen(who.scope, wanted) };
  }
}
