// What has not reached the server, in words (slice A-07-16; drawing `A07Extras`): the lines of the
// sign-out warning, what a deletion would lose, and how far a last sending is.
import type { ClinicalKey } from '@shifa/i18n';
import { dayIn, fullDate, wallClock } from '../../appointments/time.ts';
import type { NamedDiagnosis } from '../diagnosis/model.ts';
import { nameOf } from '../diagnosis/model.ts';
import { sizeText } from '../files/formats.ts';
import type { QueueFileView } from '../files/queue-view.ts';
import { nameOf as drugOf, isolated } from '../prescription/model.ts';
import { type DentalText, draftWords } from '../teeth/text.ts';
import { type ClinicalText, sectionTitle } from '../text.ts';
import { lineOf, sentValues } from '../vitals/model.ts';
import type { KeptDraft, KeptPrescription, KeptTeethRow, KeptWrite } from './store.ts';

/** The clinics' own; a kept row does not carry its branch's. */
const ZONE = 'Asia/Damascus';

export interface Left {
  notes: readonly KeptDraft[];
  writes: readonly KeptWrite[];
  /** Not those already in their chart. */
  files: readonly QueueFileView[];
}

export interface LeftLine {
  key: string;
  what: string;
  whose: string;
  detail: string;
}

export const countOf = ({ notes, writes, files }: Left) =>
  notes.length + writes.length + files.length;

/** `HH:mm`, with its date before it when it is not of today. */
export function momentOf(at: string | number): string {
  const day = dayIn(at, ZONE);
  const time = wallClock(at, ZONE);
  return day === dayIn(Date.now(), ZONE) ? time : `${fullDate(day)} ${time}`;
}

const listOf = (parts: readonly string[]) =>
  new Intl.ListFormat('ar', { type: 'conjunction' }).format(parts);

/** «الشكوى» و«الفحص». */
export const sectionsOf = (text: ClinicalText, { note }: KeptDraft) =>
  listOf(note.sections.map((s) => `«${sectionTitle(text, s.linkId)}»`));

/** «Paracetamol، Ibuprofen»; the advice alone says itself so. */
export const drugsOf = (text: ClinicalText, { draft }: KeptPrescription): string =>
  draft.content.lines.length === 0
    ? text('keptRxAdvice')
    : draft.content.lines.map((l) => isolated(drugOf(l))).join('، ');

/** How many of them there are: one row holds all of a visit's. */
export const teethCount = ({ teeth: { queue, clashes, refused } }: KeptTeethRow): number =>
  clashes.reduce((all, c) => all + c.mine.length, queue.length + refused.length);
/** What was recorded on the teeth, in its order; what was taken back again tells nothing. */
export const teethLines = (dental: DentalText, { teeth }: KeptTeethRow): string[] =>
  [...teeth.queue, ...teeth.clashes.flatMap((c) => c.mine), ...teeth.refused]
    .filter(({ draft }) => draft.kind !== 'undo')
    .map((q) => draftWords(dental, q.draft, null, q.teeth));

const FEW = 3;
/** A write in one line: the values, the diagnosis, the drugs, or the first of the teeth. */
export const detailOf = (text: ClinicalText, dental: DentalText, row: KeptWrite): string => {
  switch (row.kind) {
    case 'vitals':
      return lineOf(sentValues(row.body.values));
    case 'diagnosis':
      return nameOf(row.named satisfies NamedDiagnosis);
    case 'prescription':
      return drugsOf(text, row);
    case 'teeth': {
      const lines = teethLines(dental, row);
      return `${lines.slice(0, FEW).join('؛ ')}${lines.length > FEW ? '…' : ''}`;
    }
  }
};

const WHAT = {
  vitals: 'signOutRowVitals',
  diagnosis: 'signOutRowDiagnosis',
  prescription: 'signOutRowRx',
  teeth: 'signOutRowTeeth',
} as const satisfies Record<KeptWrite['kind'], ClinicalKey>;

function byPatient(files: readonly QueueFileView[]) {
  const of = new Map<string, { name: string; files: QueueFileView[] }>();
  for (const view of files) {
    const { patientId, patientName } = view.file;
    const chart = of.get(patientId) ?? { name: patientName, files: [] };
    chart.files.push(view);
    of.set(patientId, chart);
  }
  return [...of];
}

export function linesOf(
  text: ClinicalText,
  dental: DentalText,
  { notes, writes, files }: Left,
): LeftLine[] {
  return [
    ...notes.map((note) => ({
      key: note.id,
      what: text('signOutRowNote'),
      whose: text('signOutRowNoteOf', { name: note.patientName, sections: sectionsOf(text, note) }),
      detail: text('signOutRowNoteAt', { time: momentOf(note.at) }),
    })),
    ...writes.map((row) => ({
      key: row.id,
      what: text(WHAT[row.kind]),
      whose: text('signOutRowOf', { name: row.patientName }),
      detail: detailOf(text, dental, row),
    })),
    ...byPatient(files).map(([id, chart]) => ({
      key: `files:${id}`,
      what: text('signOutRowFiles'),
      whose: `${text('signOutFiles', { count: chart.files.length })} · ${sizeText(
        chart.files.reduce((all, f) => all + f.file.size, 0),
      )}`,
      detail: text('signOutRowFilesOf', { name: chart.name }),
    })),
  ];
}

/** «نص «الفحص» في زيارة … وملفان لم يُرفعا»: what a deletion loses, by name. */
export const lostOf = (text: ClinicalText, { notes, writes, files }: Left): string =>
  listOf([
    ...notes.map((note) =>
      text('signOutLostNote', { sections: sectionsOf(text, note), name: note.patientName }),
    ),
    ...writes.map((row) => {
      const name = row.patientName;
      if (row.kind === 'vitals') return text('signOutLostVitals', { name });
      if (row.kind === 'teeth') return text('signOutLostTeeth', { name });
      return row.kind === 'prescription'
        ? text('signOutLostRx', { name })
        : text('signOutLostDiagnosis', { diagnosis: nameOf(row.named), name });
    }),
    ...(files.length === 0 ? [] : [text('signOutLostFiles', { count: files.length })]),
  ]);

/** Of what waited when the sending began, 0 to 100: a file counts by its bytes. */
export function sentShare(before: number, left: Left): number {
  const files = left.files.reduce(
    (all, f) => all + (f.file.size === 0 ? 0 : Math.min(1, f.offset / f.file.size)),
    0,
  );
  const gone = before - countOf(left) + files;
  return before === 0 ? 100 : Math.round(Math.min(1, Math.max(0, gone / before)) * 100);
}
