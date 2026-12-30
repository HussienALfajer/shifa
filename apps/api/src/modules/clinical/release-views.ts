// `Release` as every answer shows it, and who changes one (spec A-11b criteria 21 to 24 and its
// Permissions; slice A-11b-03): `clinical.release` in the branch, on one's own visit or document, or on
// a file of a patient one treats; never in a support session, which reads the states.
import { Inject, Injectable } from '@nestjs/common';
import type { ConsentPaper, IssuedDocument, Release, ReleaseAction } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { ApiError } from '../../platform/errors.ts';
import { type ClinicalChart, chartsTreatedBy } from '../patients/index.ts';
import { type DocumentRow, documentHeads } from './documents-store.ts';
import { PatientApp } from './patient-app.ts';
import { accountOf, isOwner, type Seen, seenOf, withoutRelease } from './release-seen.ts';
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

/** `seen` of `row`'s chart, with it among its releases; undefined: nothing was decided yet. */
export function releaseView(
  row: ReleaseRow | undefined,
  { names, account, openings }: Seen,
  allowed: readonly ReleaseAction[],
): Release {
  const shown = row?.state === 'shown' && account === 'none' ? 'waiting_account' : row?.state;
  const opened = row === undefined ? [] : (openings.get(row.id) ?? []);
  const now = opened.find((o) => o.version === row?.version);
  const earlier = opened.findLast((o) => o.version !== row?.version);
  return {
    state: shown ?? 'hidden',
    how: row?.how ?? null,
    at: row?.at.toISOString() ?? null,
    byName: row === undefined ? null : (names.get(row.by) ?? null),
    openedAt: now?.at.toISOString() ?? null,
    earlierOpenedAt: earlier?.at.toISOString() ?? null,
    version: row?.version ?? 0,
    allowed: [...allowed],
  };
}

/** What the owner may do in the stead of a doctor who cannot any more: take back, nothing else. */
export const takeBackOnly = (row: ReleaseRow | undefined): ReleaseAction[] =>
  row?.state === 'shown' ? ['hide'] : [];

type ChartState = ClinicalChart['state'];

/** What may be done with a paper or a file by who may: from an archived chart, taken back alone. */
export const showOrHide = (row: ReleaseRow | undefined, chart: ChartState): ReleaseAction[] =>
  row?.state === 'shown' ? ['hide'] : chart === 'active' ? ['show'] : [];

export const summaryActions = (row: ReleaseRow | undefined, chart: ChartState): ReleaseAction[] =>
  row?.state === 'shown' && chart === 'active' ? ['edit', 'hide'] : showOrHide(row, chart);

/** Of a consent, what the patient signed is a no: in the app it would read as a consent. */
const isRefusal = ({ content }: Pick<DocumentRow, 'content'>): boolean =>
  (content['consent'] as Partial<ConsentPaper> | null | undefined)?.how === 'refused';

/**
 * Whether the patient may ever get the paper itself: not a printed mouth, an offer of a plan, nor a
 * refusal they signed (B-02c criterion 16: a signed consent alone).
 */
export const isReleased = (document: Pick<DocumentRow, 'kind' | 'content'>): boolean =>
  document.kind !== 'dental_chart' && document.kind !== 'dental_offer' && !isRefusal(document);

/** Cancelled as another patient's, or a consent made by mistake: never shown again. */
export const isBarred = ({
  kind,
  cancelReason,
}: Pick<DocumentRow, 'kind' | 'cancelReason'>): boolean =>
  cancelReason === 'wrong_patient' || (kind === 'dental_consent' && cancelReason !== null);

export const actionsOn = (
  document: Pick<DocumentRow, 'cancelReason' | 'kind' | 'content'>,
  row: ReleaseRow | undefined,
  chart: ChartState,
): ReleaseAction[] => (isBarred(document) || !isReleased(document) ? [] : showOrHide(row, chart));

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
  const [first] = rows;
  if (!first) return [];
  const seen = await seenOf(tx, first.patientId, [...releases.values()]);
  const unable = isOwner(who)
    ? await withoutRelease(
        tx,
        rows.map((r) => r.doctorMemberId),
      )
    : null;
  return rows.map((row) => {
    const head = heads.get(row.id);
    if (!head) throw new Error('no head of a document');
    const release = releases.get(row.id);
    const allowed = releasesDocument(who, me, row)
      ? actionsOn(row, release, chart)
      : unable?.has(row.doctorMemberId) === true
        ? takeBackOnly(release)
        : [];
    return { ...head, release: releaseView(release, seen, allowed) };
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

  async offer(tx: Tx, chartId: string, kind: DocumentRow['kind'], at: Date) {
    const appDefault = await this.app.appears(tx, kind, at);
    return { appDefault, account: await accountOf(tx, chartId) };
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
