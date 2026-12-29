// What the teeth mean for the visit's bar and for signing (slice B-01-05; spec B-01a criteria 17, 19,
// 20): why signing waits, and in its question what of this visit is locked with it.
import { type Held, type Mouth, standing, unitsWith } from '@shifa/dental-chart';
import type { Visit } from '../data.ts';
import type { TeethBar } from '../visit/visit-bar.tsx';
import type { DentalText } from './text.ts';
import type { Recording } from './use-recording.ts';
import type { VisitTeeth } from './use-teeth.ts';

function whyHeld(text: DentalText, { view, online, saver }: VisitTeeth): string | undefined {
  const { state, clashes } = view;
  if (state.kind === 'closed') return saver.unsaved ? text('barClosed') : undefined;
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
    inFront,
  }: { visit: Visit; teeth: VisitTeeth; rec: Recording; inFront: boolean },
): TeethBar {
  const records = visit.teeth === 'record';
  return {
    holds: records || teeth.saver.unsaved ? whyHeld(text, teeth) : undefined,
    assistant:
      records && !visit.own ? text('barAssistant', { doctor: visit.doctor.name }) : undefined,
    ready: records && inFront ? text('barReady') : undefined,
    asked: askedWords(text, visit, teeth, rec),
  };
}
