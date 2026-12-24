// What the device kept of a draft, put back under words already typed on its page (slice A-08-08; spec
// A-08 criterion 8, «Offline»). Three ways: what the page has, what the device has, and what both
// started from (`savedKey`), so a dose changed on the device is not lost to the old one, and a line
// taken away there stays away. A line both changed stays twice, marked: the doctor decides.
import { contentKey, type DraftContent, type DraftLine, merged, newId } from './model.ts';

/** The lines and the advice a `keyOf` says. */
const partsOf = (key: string) => JSON.parse(key) as [[id: string, said: unknown][], string | null];

const looked = (line: DraftLine): DraftLine => ({ ...line, mark: { kind: 'merged' } });

export function rejoined(here: DraftContent, kept: DraftContent, savedKey: string): DraftContent {
  const [savedLines, savedAdvice] = partsOf(savedKey);
  const before = new Map(savedLines.map(([id, said]) => [id, JSON.stringify(said)]));
  const device = new Map(kept.lines.map((l) => [l.id, l]));
  const lines = here.lines.flatMap((line): DraftLine[] => {
    const was = before.get(line.id);
    const now = contentKey(line);
    const other = device.get(line.id);
    // Taken away on the device; one changed here since stays.
    if (other === undefined) return was !== undefined && now === was ? [] : [line];
    const then = contentKey(other);
    if (then === now || then === was) return [line];
    if (now === was) return [other];
    return [looked(line), looked({ ...other, id: newId() })];
  });
  const ids = new Set(here.lines.map((l) => l.id));
  const only = kept.lines.filter((line) => {
    if (ids.has(line.id)) return false;
    // Taken away here, and the device had only the old words of it.
    const was = before.get(line.id);
    return was === undefined || contentKey(line) !== was;
  });
  const words = (content: DraftContent) => content.advice.trim();
  const advice =
    words(kept) === (savedAdvice ?? '')
      ? here.advice
      : words(here) === (savedAdvice ?? '')
        ? kept.advice
        : merged({ lines: [], advice: here.advice }, { lines: [], advice: kept.advice }).advice;
  return { lines: [...lines, ...only], advice };
}
