// What the teeth mean for the visit's bar and for signing (slice B-01-05; spec B-01a criteria 17, 19,
// 20): why signing waits, and in its question what of this visit is locked with it.
import { type Held, type Mouth, standing, unitsWith } from '@shifa/dental-chart';
import type { Visit } from '../data.ts';
import type { DeviceView } from '../device/store.ts';
import { teethRow } from '../device/store.ts';
import type { TeethBar } from '../visit/visit-bar.tsx';
import type { DentalText } from './text.ts';
import type { Recording } from './use-recording.ts';
import type { VisitTeeth } from './use-teeth.ts';
import type { TeethNote } from './use-teeth-note.ts';

/**
 * Recorded for this visit on this device and not on this page: another tab has it open, or it was
 * stopped and waits in «ما لم يُرسل».
 */
export const isElsewhere = (device: DeviceView, visitId: string, { kept }: VisitTeeth): boolean =>
  !kept.keeps && device.writes.some((row) => row.id === teethRow(visitId));

/** This member records nothing more here, and what is left on the page will not go by itself. */
export function isShut(visit: Visit, { mouth, view }: VisitTeeth): boolean {
  if (view.state.kind === 'closed') return true;
  const isOpen = visit.teeth === 'record' && mouth !== 'denied' && view.read?.writing !== null;
  return !isOpen && (view.state.kind === 'conflict' || view.state.kind === 'refused');
}

function whyHeld(text: DentalText, visit: Visit, teeth: VisitTeeth): string | undefined {
  const { view, online, saver } = teeth;
  const { state, clashes } = view;
  if (isShut(visit, teeth)) return saver.unsaved ? text('barClosed') : undefined;
  if (state.kind === 'conflict') {
    const number = clashes[0]?.teeth[0] ?? 0;
    return number === 0 ? text('barClashMouth') : text('barClash', { number: String(number) });
  }
  // On its way it is only waited for once signing is pressed.
  if (state.kind === 'waiting' || (state.kind === 'sending' && !online)) return text('barWaits');
  return state.kind === 'refused' ? text('barRefused') : undefined;
}

/** What this visit wrote and still stands: a bridge once. */
function writtenIn(mouth: Mouth, visitId: string) {
  const isHere = (r: Held) => r.events.some((e) => e.visitId === visitId && e.kind !== 'ended');
  const records = standing(mouth.records).filter(isHere);
  return {
    records: records.filter((r) => unitsWith(records, r)[0] === r),
    words: [...standing(mouth.notes), ...standing(mouth.diagnoses)].filter(isHere),
    wrong: [...mouth.records, ...mouth.notes, ...mouth.diagnoses].filter(
      ({ ended, events }) =>
        ended?.how === 'wrong' && events.find((e) => e.id === ended.eventId)?.visitId === visitId,
    ),
    others: [...standing(mouth.dentitions), ...standing(mouth.settlements)].filter(isHere),
  };
}

/** Also true while it is not known: the server says. */
export function isWritten({ view, visitId }: VisitTeeth): boolean {
  if (view.mouth === null || visitId === null) return true;
  return Object.values(writtenIn(view.mouth, visitId)).some((all) => all.length > 0);
}

/** What the note does not say of the teeth, or no longer truly. */
function noteWords(text: DentalText, note: TeethNote | null, section: string): string[] {
  if (note === null) return [];
  const { lines, stale, fits } = note;
  return [
    ...(stale === '' ? [] : [text('signStale')]),
    ...(lines.length === 0 ? [] : [text('signLines', { count: lines.length })]),
    ...(lines.length === 0 || fits ? [] : [text('signTooLong', { section })]),
  ];
}

function askedWords(text: DentalText, visit: Visit, teeth: VisitTeeth, rec: Recording): string[] {
  const { mouth, facts } = teeth.view;
  const begun = [...new Set(Object.keys(rec.drafts).map((key) => key.split(':')[1] ?? ''))];
  const lines: string[] = [];
  if (begun.length > 0) lines.push(text('signDrafts', { teeth: begun.join('، ') }));
  if (rec.surfaces.length > 0) lines.push(text('signPicked'));
  if (mouth === null) return lines;
  const { records, words, wrong } = writtenIn(mouth, visit.id);
  const counts = [
    ...(records.length > 0 ? [text('signRecords', { count: records.length })] : []),
    ...(wrong.length > 0 ? [text('signWrong', { count: wrong.length })] : []),
    ...(words.length > 0 ? [text('signWords', { count: words.length })] : []),
  ];
  if (counts.length > 0) lines.push(text('signCounts', { counts: counts.join('، ') }));
  // What an assistant recorded is confirmed by the signature, so it is named.
  const by = Map.groupBy(
    records.flatMap((r) => facts.get(r.said?.id ?? '')?.byName ?? []),
    (name) => name,
  );
  by.delete(visit.doctor.name);
  for (const [name, all] of by) lines.push(text('signHers', { name, count: all.length }));
  return lines;
}

export function barOf(
  text: DentalText,
  {
    visit,
    teeth,
    rec,
    note,
    section,
    onAdd,
    inFront,
    elsewhere,
  }: {
    visit: Visit;
    teeth: VisitTeeth;
    rec: Recording;
    note: TeethNote | null;
    /** The name of the section the lines go to. */
    section: string;
    /** Shows the lines before they are added. */
    onAdd: () => void;
    inFront: boolean;
    elsewhere: boolean;
  },
): TeethBar {
  const records = visit.teeth === 'record';
  return {
    holds:
      (records || teeth.saver.unsaved ? whyHeld(text, visit, teeth) : undefined) ??
      (elsewhere ? text('barElsewhere') : undefined),
    assistant:
      records && !visit.own ? text('barAssistant', { doctor: visit.doctor.name }) : undefined,
    ready: records && inFront ? text('barReady') : undefined,
    asked: [...askedWords(text, visit, teeth, rec), ...noteWords(text, note, section)],
    ...(note === null || note.lines.length === 0
      ? {}
      : {
          // On the note the same press stands under the section.
          ...(inFront
            ? { add: { label: text('noteLinesBar', { count: note.lines.length }), run: onAdd } }
            : {}),
          ...(note.fits
            ? {
                signs: { with: text('signWith'), without: text('signWithout'), add: note.add },
              }
            : {}),
        }),
  };
}
