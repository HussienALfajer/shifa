// What a write on the teeth says (slice B-01-05; spec B-01a criteria 12–15): what was recorded and
// what ended with it, why nothing was; and the question before it ends what nobody spoke of.
import { type Item, mustAsk } from '@shifa/dental-chart';
import { useRef } from 'react';
import type { Draft, Queued } from './command.ts';
import type { Checked, Written } from './teeth-view.ts';
import {
  type DentalText,
  didLine,
  draftWords,
  endedWords,
  listed,
  placeWords,
  planName,
  whyWords,
} from './text.ts';
import type { TeethPage } from './use-teeth.ts';

export interface Reason {
  reason?: string;
  reasonText?: string;
}
/** A record that is not made before the dentist has seen what it does. */
export interface Waiting {
  readonly title: string;
  readonly action: string;
  /** The tooth goes out, or has gone out: what makes it bleed is said again. */
  readonly out: boolean;
  /** What it would end, each in words. */
  readonly ends: readonly string[];
  readonly asksReason: boolean;
  /** A milk tooth: one more reason to take it out. */
  readonly milk: boolean;
  readonly finish: (reason: Reason) => void;
}
/** What is said beside a write, where its own words are not enough. */
export interface Telling {
  what?: string | undefined;
  after?: string | undefined;
  no?: 'lineNothing' | 'lineNotRemoved' | 'lineNotChanged' | undefined;
}

export function useWriting({
  page: { saver, view },
  text,
  n,
  onSaid,
  onRecorded,
  onAsk,
  onConsent,
}: {
  page: TeethPage;
  text: DentalText;
  /** The chosen tooth. */
  n: number | null;
  /** The line. */
  onSaid: (words: string) => void;
  /** What was taken is done with; `false`: it was refused. */
  onRecorded: (done: boolean) => void;
  onAsk: (wait: Waiting) => void;
  /** Work of which nobody can ask the server how its consent stands: true, it is asked about here, and
   * `go` records it without one. */
  onConsent: (draft: Draft, go: () => void) => boolean;
}) {
  const { mouth } = view;
  /** What a step was called where its command does not say it, for its undo. */
  const called = useRef(new Map<string, string>());
  const sentences = (...all: (string | undefined)[]) =>
    all.filter((s) => s !== undefined && s !== '').join(' ');
  const refuse = (
    checked: Exclude<Written, { done: unknown }>,
    on: readonly number[],
    no: Telling['no'],
  ) => {
    const why =
      'held' in checked
        ? text('whyHeld', { teeth: heldWords(checked.held) })
        : whyWords(text, checked.refused, on);
    onRecorded(false);
    onSaid(text(no ?? 'lineNothing', { why }));
  };
  const heldWords = (teeth: readonly number[]) =>
    teeth.map((t) => (t === 0 ? text('whole') : String(t))).join('، ');

  /** Written at once, and said. */
  const put = (draft: Draft, { what, after, no }: Telling = {}, wentOn = false): boolean => {
    if (mouth === null) return false;
    const out = saver.write(draft, wentOn);
    if (!('done' in out)) {
      refuse(out, 'tooth' in draft && draft.tooth ? [draft.tooth] : [], no);
      return false;
    }
    if (what !== undefined) called.current.set(out.done.commandId, what);
    const told = what ?? draftWords(text, draft, mouth, out.done.teeth);
    const lost = endedWords(text, mouth, saver.view().mouth, out.ended);
    // A record that is taken off or found wrong ends itself: that is what was said.
    const tells = lost !== '' && !['remove', 'mark_wrong', 'settle', 'note'].includes(draft.kind);
    onSaid(
      sentences(didLine(text, draft, told), tells ? text('lineEnded', { what: lost }) : '', after),
    );
    onRecorded(true);
    return true;
  };
  /** What of `ids` the person is asked about before `item` ends it. */
  const askedEnds = (item: Item, ids: readonly string[]): string[] => {
    if (mouth === null) return [];
    const ends = mouth.records.filter((r) => ids.includes(r.id)).map((record) => ({ record }));
    return [
      ...new Set(
        mustAsk(item, ends).map(({ record }) =>
          listed([placeWords(text, record), planName(text, record.values)]),
        ),
      ),
    ];
  };
  const endsOf = (checked: Checked) => ('ends' in checked ? checked.ends : []);
  /** Asked about first where it would end what the person did not speak of. */
  const attempt = (
    draft: Draft,
    {
      item,
      title,
      action,
      telling,
      done,
    }: {
      item: Item;
      title: string;
      action: string;
      telling?: Telling;
      done?: () => void;
    },
  ) => {
    const checked = saver.check(draft);
    if (!('ends' in checked)) {
      refuse(checked, n === null ? [] : [n], telling?.no);
      return;
    }
    const record = (wentOn: boolean) => {
      if (put({ ...draft, ends: checked.ends }, telling, wentOn)) done?.();
    };
    const finish = () => {
      const goesOn = () => {
        record(true);
      };
      if (!onConsent(draft, goesOn)) record(false);
    };
    const ends = askedEnds(item, checked.ends);
    if (ends.length === 0) finish();
    else
      onAsk({
        title,
        action,
        out: item === 'extracted',
        ends,
        asksReason: false,
        milk: false,
        finish,
      });
  };

  /** Written with all it ends, which its own words say or undo gives back. */
  const write = (draft: Draft, telling: Telling = {}): boolean => {
    const checked = saver.check(draft);
    if ('ends' in checked) return put({ ...draft, ends: checked.ends }, telling);
    refuse(checked, n === null ? [] : [n], telling.no);
    return false;
  };

  /** The step that was taken back, as it was called. */
  const calledOf = ({ commandId, draft, teeth }: Queued) =>
    called.current.get(commandId) ?? draftWords(text, draft, mouth, teeth);
  return { refuse, heldWords, put, askedEnds, endsOf, attempt, write, calledOf };
}
