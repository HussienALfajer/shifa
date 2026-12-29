// The mouth in the patient's app (spec B-01b criteria 11 to 13, 18; OD-334; slice B-01-06): one copy for
// the chart, made of what signed visits recorded, looked at before it is sent. Sent from one's own
// signed visit by a dentist, in place of the copy the patient has; taken back by the same, or by the
// clinic's owner once the doctor who sent it cannot. A sent copy never changes: what was recorded
// since is told to the dentist, not to the patient.
import { isDeepStrictEqual } from 'node:util';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  MouthCopy,
  type Release,
  type ReleasedTeeth,
  type SendTeethRequest,
  type TeethCopyPreview,
  type WithdrawSummaryRequest,
} from '@shifa/contracts';
import { membership, type Tx, tenant } from '@shifa/db';
import { changesSince, type Mouth, mouthCopy, sentRecords } from '@shifa/dental-chart';
import { eq } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { type ClinicalChart, holdMouth } from '../patients/index.ts';
import { todayIn } from '../scheduling/index.ts';
import { assertActive } from './attachment-views.ts';
import { auditedRead, mouthViewRow, visibleRecord } from './chart-access.ts';
import { branchZone } from './document-paper.ts';
import { changeRelease } from './release-change.ts';
import { seenOf, standsInFor } from './release-seen.ts';
import {
  findRelease,
  type ReleaseActor,
  type SentMouth,
  sentMouth,
  writeRelease,
} from './release-store.ts';
import { mayRelease, releaseView, summaryActions, takeBackOnly } from './release-views.ts';
import { isDentist } from './teeth-access.ts';
import {
  ageOn,
  assertSeen,
  assertSettled,
  mouthOfChart,
  signedMouth,
  versionsIn,
} from './teeth-mouth.ts';
import {
  assertOwn,
  type ClinicalWho,
  ownWritable,
  type ReadableVisit,
  readable,
  readableVisit,
} from './visit-access.ts';
import { findVisit, heldCommand, lockVisit } from './visit-store.ts';

const ADULT = 18;
/** Whom the words speak to: of a child, the parent. */
export function listenerOf(chart: ClinicalChart, today: string): MouthCopy['to'] {
  if (ageOn(chart, today) >= ADULT) return 'self';
  return chart.sex === 'male' ? 'son' : 'daughter';
}

@Injectable()
export class TeethReleaseService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
  ) {}

  /** The chart's copy beside the other releases of `visit`; null: none, and nothing to send. */
  async of(tx: Tx, who: ClinicalWho, visit: ReadableVisit): Promise<ReleasedTeeth | null> {
    const { chart } = visit;
    const release = await findRelease(tx, { patientId: chart.id });
    const mouth = await this.#mouth(tx, visit);
    if (!release && sentRecords(mouth).length === 0) return null;
    const last = release && (await sentMouth(tx, release));
    const allowed = (await this.#sends(tx, who, visit))
      ? summaryActions(release, chart.state)
      : last && ((await this.#sends(tx, who, visit, last)) || (await this.#standsIn(tx, who, last)))
        ? takeBackOnly(release)
        : [];
    return {
      release: releaseView(release, await seenOf(tx, chart.id, [release]), allowed),
      changes:
        last && release.state === 'shown'
          ? changesSince(last.sent, mouth).map((c) => ({ ...c }))
          : [],
    };
  }

  preview(who: ClinicalWho, visitId: string, requestId: string): Promise<TeethCopyPreview> {
    return auditedRead(this.tenants, who, async (tx) => {
      const visit = await readableVisit(tx, who, visitId);
      await this.#assertSends(tx, who, visit);
      assertActive(visit.chart);
      const { copy, mouth } = await this.#copy(tx, visit);
      return {
        answer: { copy, versions: versionsIn(mouth) },
        row: mouthViewRow(who, visit.chart.id, visitId, requestId),
      };
    });
  }

  send(
    who: ClinicalWho,
    visitId: string,
    { commandId, expectVersion, versions }: SendTeethRequest,
    requestId: string,
  ): Promise<Release> {
    const hash = this.hashes.of([expectVersion, versions]);
    const kind = 'release_teeth';
    const change = { commandId, kind, targetId: visitId, expectVersion, hash } as const;
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, who.scope.tenantId, commandId);
      const visit = await readable(tx, who, await lockVisit(tx, visitId));
      const { chart } = visit;
      await this.#assertSends(tx, who, visit);
      await holdMouth(tx, chart.id);
      const of = { patientId: chart.id };
      const row = await changeRelease(tx, who, change, command, of, async (before) => {
        assertActive(chart);
        const { copy, mouth } = await this.#copy(tx, visit);
        assertSeen(mouth, versions);
        const last = before && (await sentMouth(tx, before));
        // The same copy of the same day is no new version for the patient to open, unless the chart
        // names a change since: sending is what answers that.
        const isSame = last !== undefined && isDeepStrictEqual(last.copy, copy);
        const isAnswered = last !== undefined && changesSince(last.sent, mouth).length === 0;
        if (before?.state === 'shown' && isSame && isAnswered) return before;
        const actor = this.#actor(who, chart.id, requestId);
        return writeRelease(tx, actor, of, before, {
          state: 'shown',
          how: 'by_doctor',
          mouth: { visitId, copy, sent: sentRecords(mouth) },
        });
      });
      const allowed = summaryActions(row, chart.state);
      return releaseView(row, await seenOf(tx, chart.id, [row]), allowed);
    });
  }

  withdraw(
    who: ClinicalWho,
    visitId: string,
    { commandId, expectVersion }: WithdrawSummaryRequest,
    requestId: string,
  ): Promise<Release> {
    // The visit's summary is withdrawn by the same kind of command.
    const hash = this.hashes.of(['teeth', expectVersion]);
    const kind = 'release_withdraw';
    const change = { commandId, kind, targetId: visitId, expectVersion, hash } as const;
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, who.scope.tenantId, commandId);
      const row = await lockVisit(tx, visitId);
      // The release is the chart's: a send from another of its visits waits here.
      if (row) await holdMouth(tx, row.patientId);
      const before = row && (await findRelease(tx, { patientId: row.patientId }));
      const last = before && (await sentMouth(tx, before));
      const stead = last !== undefined && (await this.#standsIn(tx, who, last));
      const visit = await readable(tx, who, row, () => Promise.resolve(stead));
      const { chart } = visit;
      if (!stead) await this.#assertSends(tx, who, visit, last);
      const of = { patientId: chart.id };
      const now = await changeRelease(tx, who, change, command, of, async (held) => {
        if (!held) throw new ApiError(409, 'stale');
        if (held.state !== 'shown') return held;
        const next = { state: 'withdrawn', how: 'by_doctor' } as const;
        return writeRelease(tx, this.#actor(who, chart.id, requestId), of, held, next);
      });
      const mayAgain = !stead && (await this.#sends(tx, who, visit));
      const allowed = mayAgain ? summaryActions(now, chart.state) : takeBackOnly(now);
      return releaseView(now, await seenOf(tx, chart.id, [now]), allowed);
    });
  }

  async #mouth(tx: Tx, { row, chart }: ReadableVisit): Promise<Mouth> {
    const today = todayIn(await branchZone(tx, row.branchId), this.clock);
    return signedMouth(await mouthOfChart(tx, chart, today));
  }

  /** The copy as it would be sent now; 404 where nothing is recorded. */
  async #copy(tx: Tx, visit: ReadableVisit): Promise<{ copy: MouthCopy; mouth: Mouth }> {
    const { row, chart } = visit;
    const mouth = await this.#mouth(tx, visit);
    const sent = await findRelease(tx, { patientId: chart.id });
    // Once one was sent, an emptied mouth corrects it.
    if (sentRecords(mouth).length === 0 && sent?.state !== 'shown') throw new NotFoundException();
    assertSettled(mouth);
    const [doctor] = await tx
      .select({ name: membership.displayName })
      .from(membership)
      .where(eq(membership.id, row.doctorMemberId));
    const [clinic] = await tx.select({ name: tenant.name }).from(tenant);
    if (!doctor || !clinic) throw new Error('a visit without its doctor or clinic');
    const takenOn = todayIn(await branchZone(tx, row.branchId), this.clock);
    const to = listenerOf(chart, takenOn);
    const head = { takenOn, doctorName: doctor.name, clinicName: clinic.name, to };
    return { copy: MouthCopy.parse(mouthCopy(mouth, head)), mouth };
  }

  /** A dentist on their own signed visit, or whoever sent what the patient has. */
  async #sends(tx: Tx, who: ClinicalWho, visit: ReadableVisit, last?: SentMouth): Promise<boolean> {
    const { row, me } = visit;
    if (row.state !== 'signed' || !ownWritable(who, visit) || !mayRelease(who, row.branchId)) {
      return false;
    }
    return me !== null && ((await isDentist(tx, me)) || last?.visitId === row.id);
  }

  async #assertSends(
    tx: Tx,
    who: ClinicalWho,
    visit: ReadableVisit,
    last?: SentMouth,
  ): Promise<void> {
    assertOwn(who, visit);
    if (!mayRelease(who, visit.row.branchId)) throw new ApiError(403, 'forbidden');
    if (visit.row.state !== 'signed') throw new ApiError(409, 'not_signed');
    if (!(await this.#sends(tx, who, visit, last))) throw new ApiError(403, 'forbidden');
    // The whole mouth goes out or comes back, so the chart is asked for as in a read of it.
    await visibleRecord(tx, who, visit.chart.id);
  }

  /** The clinic's owner, once the doctor who sent it cannot take it back (OD-293). */
  async #standsIn(tx: Tx, who: ClinicalWho, { visitId }: SentMouth): Promise<boolean> {
    const from = await findVisit(tx, visitId);
    return from !== undefined && (await standsInFor(tx, who, from.doctorMemberId));
  }

  #actor({ scope }: ClinicalWho, patientId: string, requestId: string): ReleaseActor {
    const { tenantId, userId } = scope;
    return { tenantId, patientId, userId, requestId, at: this.clock.now() };
  }
}
