// The port of consents (B-02-09) that the clinical module asks: what a paper, a row of the timeline and
// a tooth say of the consent they show.
import { Injectable } from '@nestjs/common';
import type { ConsentBrief, ToothConsent, WorkWithoutConsent } from '@shifa/contracts';
import { dentalConsent, type Tx } from '@shifa/db';
import { and, desc, eq, inArray, isNotNull, isNull, lt, or } from 'drizzle-orm';
import { userNames } from '../billing/index.ts';
import type { ConsentsPort, RefusalRow, TakenBack } from '../clinical/index.ts';
import { consentsOfChart, wordsOfChart } from './consent-store.ts';
import { briefOf, toothConsentOf } from './consent-views.ts';
import { recordsOfWorks } from './work-store.ts';

const {
  documentId,
  state,
  saidAt,
  patientId: ofPatient,
  branchId,
  dentistMemberId,
} = dentalConsent;
/** A refusal nobody signed, cancelled since or not: a signed one is a document of its own. */
const unsigned = (patientId: string) =>
  and(
    eq(ofPatient, patientId),
    isNotNull(saidAt),
    isNull(dentalConsent.signedAt),
    isNull(documentId),
  );

@Injectable()
export class ConsentsOver implements ConsentsPort {
  async withdrawn(tx: Tx, ids: readonly string[]): Promise<ReadonlyMap<string, TakenBack>> {
    if (ids.length === 0) return new Map();
    const rows = await tx
      .select()
      .from(dentalConsent)
      .where(and(inArray(documentId, [...ids]), eq(state, 'withdrawn')));
    return new Map(
      rows.flatMap((r) =>
        r.documentId && r.saidOn && r.saidAt
          ? [[r.documentId, { on: r.saidOn, at: r.saidAt }] as const]
          : [],
      ),
    );
  }

  async ofDocuments(tx: Tx, ids: readonly string[]): Promise<ReadonlyMap<string, ConsentBrief>> {
    if (ids.length === 0) return new Map();
    const rows = await tx
      .select()
      .from(dentalConsent)
      .where(inArray(documentId, [...ids]));
    return new Map(
      rows.flatMap((r) => (r.documentId ? [[r.documentId, briefOf(r)] as const] : [])),
    );
  }

  async refusals(
    tx: Tx,
    patientId: string,
    { branches, doctorId, before, limit }: Parameters<ConsentsPort['refusals']>[2],
  ): Promise<RefusalRow[]> {
    if (branches.length === 0) return [];
    const rows = await tx
      .select()
      .from(dentalConsent)
      .where(
        and(
          unsigned(patientId),
          inArray(branchId, [...branches]),
          doctorId === undefined ? undefined : eq(dentistMemberId, doctorId),
          before &&
            or(lt(saidAt, before.at), and(eq(saidAt, before.at), lt(dentalConsent.id, before.id))),
        ),
      )
      .orderBy(desc(saidAt), desc(dentalConsent.id))
      .limit(limit);
    return rows.flatMap((r) => (r.saidAt ? [{ id: r.id, at: r.saidAt, consent: briefOf(r) }] : []));
  }

  refusalPlaces(tx: Tx, patientId: string) {
    return tx
      .selectDistinct({ branchId, doctorMemberId: dentistMemberId })
      .from(dentalConsent)
      .where(unsigned(patientId));
  }

  async ofChart(
    tx: Tx,
    patientId: string,
    reads: (branchId: string) => boolean,
  ): Promise<ToothConsent[]> {
    const all = await consentsOfChart(tx, patientId);
    return (
      all
        // One that waits, or was cancelled before anybody answered, says nothing of a tooth.
        .filter(({ row }) => reads(row.branchId) && (row.signedAt !== null || row.saidAt !== null))
        .map(toothConsentOf)
    );
  }

  async without(
    tx: Tx,
    patientId: string,
    reads: (branchId: string) => boolean,
  ): Promise<WorkWithoutConsent[]> {
    const kept = (await wordsOfChart(tx, patientId)).filter((k) => reads(k.branchId));
    const records = await recordsOfWorks(
      tx,
      kept.map((k) => k.doneId),
    );
    const names = await userNames(
      tx,
      kept.map((k) => k.createdBy),
    );
    return kept.map(({ doneId, word, on, wentOn, createdBy, createdAt }) => ({
      recordIds: records.filter((r) => r.doneId === doneId).map((r) => r.recordId),
      ...{ word, on, wentOn, byName: names.get(createdBy) ?? null, at: createdAt.toISOString() },
    }));
  }
}
