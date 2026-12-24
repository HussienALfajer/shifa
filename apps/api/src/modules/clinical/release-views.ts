// `Release` as every answer shows it, and who changes one (spec A-11b criteria 21 to 24 and its
// Permissions; slice A-11b-03): `clinical.release` in the branch, on one's own visit or document, or on
// a file of a patient one treats; never in a support session, which reads the states.
import { Inject, Injectable } from '@nestjs/common';
import type { IssuedDocument, Release, ReleaseAction } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { type ClinicalChart, chartsTreatedBy } from '../patients/index.ts';
import { type DocumentRow, documentHeads } from './documents-store.ts';
import { ACCOUNT, PatientApp } from './patient-app.ts';
import {
  findRelease,
  type ReleaseActor,
  type ReleaseRow,
  releasesOf,
  writeRelease,
} from './release-store.ts';
import { type ClinicalWho, mayWrite } from './visit-access.ts';

/** Whether the member decides what patients see in `branchId` (never in a support session). */
export const mayRelease = (who: ClinicalWho, branchId: string): boolean =>
  who.principal.support === undefined &&
  who.permissions.holdsIn(who.principal, 'clinical.release', branchId);

/**
 * The same of a chart's files, which are in no branch: a doctor who treats the patient, through any
 * role of the clinic. Of an archived chart too, so that a file can still be taken back.
 */
export const mayReleaseFiles = async (
  tx: Tx,
  who: ClinicalWho,
  me: string | null,
  chartId: string,
): Promise<boolean> =>
  who.principal.support === undefined &&
  who.permissions.holds(who.principal, 'clinical.release') &&
  who.permissions.holds(who.principal, 'clinical.notes.write') &&
  (await chartsTreatedBy(tx, me, [chartId])).has(chartId);

/** 403 for who ticks or unticks «يظهر في تطبيق المريض» without the right to. */
export function assertMayTick(
  who: ClinicalWho,
  branchId: string,
  showInApp: boolean | undefined,
): void {
  if (showInApp !== undefined && !mayRelease(who, branchId)) throw new ApiError(403, 'forbidden');
}

/** Whether the member changes the release of `document`: its own doctor, still with both rights. */
export const releasesDocument = (
  who: ClinicalWho,
  me: string | null,
  { doctorMemberId, branchId }: Pick<DocumentRow, 'doctorMemberId' | 'branchId'>,
): boolean =>
  me !== null && me === doctorMemberId && mayWrite(who, branchId) && mayRelease(who, branchId);

/** `rows` need their authors' `names`; undefined: nothing was decided yet. */
export function releaseView(
  row: ReleaseRow | undefined,
  names: ReadonlyMap<string, string>,
  allowed: readonly ReleaseAction[],
): Release {
  const shown = row?.state === 'shown' && ACCOUNT === 'none' ? 'waiting_account' : row?.state;
  return {
    state: shown ?? 'hidden',
    how: row?.how ?? null,
    at: row?.at.toISOString() ?? null,
    byName: row === undefined ? null : (names.get(row.by) ?? null),
    // Nobody opens anything before there are accounts (A-11b-04).
    openedAt: null,
    earlierOpenedAt: null,
    version: row?.version ?? 0,
    allowed: [...allowed],
  };
}

export const namesOf = (tx: Tx, rows: readonly (ReleaseRow | undefined)[]) =>
  namesByUser(
    tx,
    rows.flatMap((r) => (r ? [r.by] : [])),
  );

type ChartState = ClinicalChart['state'];

/** What may be done with a paper or a file by who may: from an archived chart, taken back alone. */
export const showOrHide = (row: ReleaseRow | undefined, chart: ChartState): ReleaseAction[] =>
  row?.state === 'shown' ? ['hide'] : chart === 'active' ? ['show'] : [];

export const summaryActions = (row: ReleaseRow | undefined, chart: ChartState): ReleaseAction[] =>
  row?.state === 'shown' && chart === 'active' ? ['edit', 'hide'] : showOrHide(row, chart);

/** A document cancelled as another patient's is never shown again. */
export const actionsOn = (
  { cancelReason }: Pick<DocumentRow, 'cancelReason'>,
  row: ReleaseRow | undefined,
  chart: ChartState,
): ReleaseAction[] => (cancelReason === 'wrong_patient' ? [] : showOrHide(row, chart));

/** Whether an issued document is shown now otherwise than its doctor asks at a second press. */
export const tickedOtherwise = (
  { release: { state } }: IssuedDocument,
  showInApp: boolean | undefined,
): boolean =>
  showInApp !== undefined && (state === 'shown' || state === 'waiting_account') !== showInApp;

/** Documents of one chart with what the patient sees of each, in the order given. */
export async function releasedDocuments(
  tx: Tx,
  who: ClinicalWho,
  me: string | null,
  rows: readonly DocumentRow[],
  chart: ChartState,
): Promise<IssuedDocument[]> {
  const heads = await documentHeads(tx, who, me, rows);
  const releases = await releasesOf(
    tx,
    'documentId',
    rows.map((r) => r.id),
  );
  const names = await namesOf(tx, [...releases.values()]);
  return rows.map((row) => {
    const head = heads.get(row.id);
    if (!head) throw new Error('no head of a document');
    const release = releases.get(row.id);
    const allowed = releasesDocument(who, me, row) ? actionsOn(row, release, chart) : [];
    return { ...head, release: releaseView(release, names, allowed) };
  });
}

export async function releasedDocument(
  tx: Tx,
  who: ClinicalWho,
  me: string | null,
  row: DocumentRow,
  chart: ChartState,
): Promise<IssuedDocument> {
  const [document] = await releasedDocuments(tx, who, me, [row], chart);
  if (!document) throw new Error('no head of a document');
  return document;
}

/** «يظهر في تطبيق المريض» at the issue of a paper. */
@Injectable()
export class IssueRelease {
  constructor(@Inject(PatientApp) private readonly app: PatientApp) {}

  async offer(tx: Tx, kind: DocumentRow['kind'], at: Date) {
    return { appDefault: await this.app.appears(tx, kind, at), account: ACCOUNT };
  }

  /** The first version, in the transaction that issues: as it appears by itself, or as ticked. */
  async issued(
    tx: Tx,
    actor: ReleaseActor,
    { documentId, kind }: { documentId: string; kind: DocumentRow['kind'] },
    showInApp: boolean | undefined,
  ): Promise<void> {
    const byItself = await this.app.appears(tx, kind, actor.at);
    const shown = showInApp ?? byItself;
    await writeRelease(tx, actor, { documentId }, await findRelease(tx, { documentId }), {
      state: shown ? 'shown' : 'hidden',
      how: shown === byItself ? 'by_itself' : 'by_doctor',
      because: 'issue',
    });
  }
}
