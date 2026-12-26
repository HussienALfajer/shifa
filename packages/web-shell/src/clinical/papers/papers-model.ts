// What «أوراق اليوم» shows of the list it holds (slice A-08-08; `A08Today`; spec A-08 criteria 43, 55,
// 56): pure, so the words typed and the chips narrow the papers without asking the server again, and
// offline too. The rule of a match is the server's own (todays-papers.service.ts).
import type { Schemas } from '@shifa/api-client-ts';
import { normaliseName } from '@shifa/contracts';
import { dayIn, fullDate, todayIn, wallClock } from '../../appointments/time.ts';

export type TodayDocument = Schemas['TodayDocument'];
export type TodayDocuments = Schemas['TodayDocuments'];
export type PaperState = 'waiting' | 'printed' | 'cancelled';
export type Shown = 'all' | PaperState;

/** A paper sent to the printer from this page and not yet said to be out. */
export interface Sent {
  at: string;
  /** Where it stood before: it stays under the same chip until somebody answers. */
  was: PaperState;
}
export type SentPapers = Readonly<Record<string, Sent>>;

export const stateOf = ({ cancelledAt, printed }: TodayDocument): PaperState =>
  cancelledAt !== null ? 'cancelled' : printed ? 'printed' : 'waiting';

/** Cancelled after it was printed, and not back yet. */
export const toTakeBack = (paper: TodayDocument): boolean =>
  paper.cancelledAfterPrint && paper.recoveredAt === null;

/**
 * Only today's papers are printed here (criterion 26); of an earlier day come those to take back
 * alone, so a device whose date is wrong hides no other paper's button.
 */
export const printedHere = (paper: TodayDocument, zone: string): boolean =>
  !paper.cancelledAfterPrint || dayIn(paper.issuedAt, zone) === todayIn(zone);

/** The time of an instant, with its date when it was not today (a paper to take back, criterion 56). */
export function timeOrDate(at: string, zone: string): string {
  const day = dayIn(at, zone);
  const time = wallClock(at, zone);
  return day === todayIn(zone) ? time : `${fullDate(day)} ${time}`;
}

function matcher(query: string): (paper: TodayDocument) => boolean {
  const words = normaliseName(query)
    .split(' ')
    .filter((w) => w !== '');
  return ({ patient }) => {
    if (words.length === 1 && words[0] === String(patient.fileNumber)) return true;
    const key = normaliseName(patient.displayName);
    return words.every((w) => key.includes(w));
  };
}

export interface PatientPapers {
  fileNumber: number;
  name: string;
  papers: readonly TodayDocument[];
}

export interface PapersView {
  counts: Record<Shown, number>;
  /** By patient, in the order of the list: those to take back first, then the newest. */
  groups: readonly PatientPapers[];
}

export function viewOf(
  items: readonly TodayDocument[],
  { query, state, sent }: { query: string; state: Shown; sent: SentPapers },
): PapersView {
  const standing = (p: TodayDocument): PaperState =>
    p.cancelledAt !== null ? 'cancelled' : (sent[p.id]?.was ?? stateOf(p));
  const found = items.filter(matcher(query));
  const counts: Record<Shown, number> = { all: found.length, waiting: 0, printed: 0, cancelled: 0 };
  for (const paper of found) counts[standing(paper)] += 1;
  const groups = new Map<number, TodayDocument[]>();
  for (const paper of found) {
    if (state !== 'all' && standing(paper) !== state) continue;
    const { fileNumber } = paper.patient;
    const held = groups.get(fileNumber);
    if (held) held.push(paper);
    else groups.set(fileNumber, [paper]);
  }
  return {
    counts,
    groups: [...groups].map(([fileNumber, papers]) => ({
      fileNumber,
      name: papers[0]?.patient.displayName ?? '',
      papers,
    })),
  };
}
