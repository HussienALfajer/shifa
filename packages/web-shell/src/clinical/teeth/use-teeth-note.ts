// What of this visit's teeth its note does not say yet, and what it says that no longer holds (slice
// B-01-07; spec B-01b criteria 5, 16, 17). The dentist adds the lines; nothing in the note is changed
// from here. One place for the note, the bar and the question before signing.
import { renderNote } from '@shifa/clinical-templates/note';
import {
  type NoteLine,
  noteLines,
  staleInNote,
  stillNoted,
  type ToothHeld,
} from '@shifa/dental-chart';
import { useMemo, useState } from 'react';
import type { Visit } from '../data.ts';
import { type NoteSaver, type NoteView, withLines } from '../visit/note-saver.ts';
import { type DentalText, listed, placeWords } from './text.ts';
import type { VisitTeeth } from './use-teeth.ts';

/** Where the lines go: what was found and done is the examination's. */
export const TEETH_SECTION = 'examination';

export interface TeethNote {
  /** Not in the note yet. */
  readonly lines: readonly NoteLine[];
  /** The places whose words in the note no longer hold. */
  readonly stale: string;
  /** The section has room for the lines. */
  readonly fits: boolean;
  readonly add: () => void;
}

/** Null: this member does not write this note, or records nothing on the teeth. */
export function useTeethNote({
  visit,
  teeth,
  saver,
  view,
  writing,
  text,
}: {
  visit: Visit;
  teeth: VisitTeeth;
  saver: NoteSaver;
  view: NoteView;
  /** The note is this member's to write. */
  writing: boolean;
  text: DentalText;
}): TeethNote | null {
  const { mouth, read } = teeth.view;
  const day = visit.teeth === 'record' && writing ? (read?.writing?.day ?? null) : null;
  const { sections } = view;
  const own = sections.find((s) => s.linkId === TEETH_SECTION);
  const max =
    renderNote({ template: visit.template, answers: [] }).find((s) => s.linkId === TEETH_SECTION)
      ?.maxLength ?? 0;
  // What this page showed: a record the server did not take leaves the mouth, its line stays.
  const [seen] = useState(() => new Map<string, ToothHeld>());
  return useMemo(() => {
    if (mouth === null || day === null || own?.conflict !== null) return null;
    const say = (key: string, values?: Record<string, string>) => text(key as never, values);
    for (const r of mouth.records) seen.set(r.id, r);
    const whole = {
      day,
      lost: seen,
      noted: sections.flatMap((s) => s.noted),
      text: sections.map((s) => s.text).join('\n'),
    };
    const noted = stillNoted(mouth, whole, say);
    const lines = noteLines(mouth, { visitId: visit.id, day, noted }, say);
    const byId = new Map(mouth.records.map((r) => [r.id, r]));
    const places = staleInNote(mouth, { ...whole, noted }, say).flatMap(({ recordId }) => {
      const record = byId.get(recordId) ?? seen.get(recordId);
      return record === undefined ? [] : [placeWords(text, record)];
    });
    return {
      lines,
      stale: listed([...new Set(places)]),
      fits: withLines(own.text, lines).length <= max,
      add: () => {
        saver.addRecords(TEETH_SECTION, lines);
      },
    };
  }, [mouth, day, own, sections, visit.id, max, saver, text, seen]);
}
