// What stands beside recording (B-01b): the day that is looked at, the note, what is told, printed
// and sent. Nothing here writes to the mouth.
import { useMemo, useState } from 'react';
import type { Chart } from '../dental/model.ts';
import { only, type Shown } from '../mouth/records.ts';
import { changesSince } from './changes.ts';
import { drawn, signsOf } from './drawn.ts';
import type { Mouth } from './mouth.ts';
import { type NoteLine, noteLines, staleLines } from './note-text.ts';
import { doneHere, mouthOn, type Photo } from './past.ts';
import type { Issued } from './print.tsx';
import type { Release } from './release.ts';
import type { Listener } from './tell.ts';
import { MOST, tellAll } from './tell.ts';
import type { VisitState } from './use-visit.ts';

export type Open =
  | { what: 'day' | 'print' | 'send' | 'note' }
  | { what: 'told'; start: () => void }
  | { what: 'history'; n: number }
  | { what: 'photo'; photo: Photo; fresh: boolean }
  | { what: 'issued'; paper: Issued; fresh?: boolean };

export function useReading(visit: VisitState, to: Listener, sent: Release) {
  const live = visit.mouth;
  const [day, setDay] = useState<string | undefined>(undefined);
  const [open, setOpen] = useState<readonly Open[]>([]);
  const [note, setNote] = useState('');
  const [written, setWritten] = useState<readonly NoteLine[]>([]);
  const [issued, setIssued] = useState<readonly Issued[]>([]);
  const [release, setRelease] = useState(sent);
  const [left, setLeft] = useState<ReadonlySet<number> | undefined>(undefined);
  const mouth = useMemo(() => (day ? mouthOn(live, day) : live), [live, day]);
  const paint = useMemo(
    () => (chart: Chart, shown: Shown) =>
      shown === 'here' ? drawn(doneHere(mouth)) : only(drawn({ ...mouth, chart }), shown),
    [mouth],
  );
  const signs = useMemo(
    () => (shown: Shown) => {
      const all = signsOf(shown === 'here' ? doneHere(mouth) : mouth);
      if (shown === 'all' || shown === 'here') return all;
      return Object.fromEntries(
        Object.entries(all).map(([n, s]) => [
          n,
          s.filter((x) => x.planned === (shown === 'planned')),
        ]),
      );
    },
    [mouth],
  );
  const all = useMemo(() => tellAll(mouth, to), [mouth, to]);
  // More than a patient can take in at once waits, until the dentist chooses it.
  const out = useMemo(() => left ?? new Set(all.slice(MOST).map((s) => s.n)), [left, all]);
  const told = useMemo(() => all.filter((s) => !out.has(s.n)), [all, out]);
  const fresh = useMemo(() => noteLines(live, written), [live, written]);
  const stale = useMemo(() => staleLines(live, written, note), [live, written, note]);
  const here = useMemo(() => doneHere(mouth), [mouth]);
  const changes = useMemo(
    () => (release.state === 'sent' && release.copy ? changesSince(release.copy, live) : []),
    [release, live],
  );
  return {
    day,
    setDay: (d: string | undefined) => {
      setDay(d);
      // What the day is, is said on top.
      document.querySelector('.v-scroll')?.scrollTo({ top: 0 });
    },
    /** The mouth of today, whatever day is looked at. */
    live,
    mouth,
    paint,
    signs,
    all,
    told,
    left: out,
    setLeft,
    /** The dialogs, the last one on top. */
    open,
    show: (o: Open) => {
      setOpen([...open, o]);
    },
    shut: () => {
      setOpen(open.slice(0, -1));
    },
    /** One dialog in place of the last. */
    swap: (o: Open) => {
      setOpen([...open.slice(0, -1), o]);
    },
    note,
    setNote,
    /** What was recorded in this visit and is not in the note yet. */
    fresh,
    /** Lines of the note whose record was changed or taken off since. */
    stale,
    /** Only what this clinic did. */
    here,
    addToNote: (lines: readonly NoteLine[]) => {
      const text = lines.map((l) => l.text).join('\n');
      setNote(note.trim() === '' ? text : `${note.trimEnd()}\n${text}`);
      setWritten([...written, ...lines]);
    },
    issued,
    issue: (of: Mouth, on: string) => {
      const paper = {
        number: `2026-${String(512 + issued.length).padStart(6, '0')}`,
        mouth: of,
        day: on,
      };
      setIssued([...issued, paper]);
      return paper;
    },
    release,
    send: () => {
      setRelease({
        state: 'sent',
        copy: live,
        at: '28/12/2026، 11:08',
        opened: undefined,
        versions: release.versions + 1,
      });
    },
    withdraw: () => {
      setRelease({ ...release, state: 'withdrawn', at: '28/12/2026، 11:20' });
    },
    changes,
    changed: changes.length > 0,
  };
}
export type Reading = ReturnType<typeof useReading>;
