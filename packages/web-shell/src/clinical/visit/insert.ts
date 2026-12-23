// Putting a phrase into a section's text (slice A-07-11): over the selection, one space from what is
// before and after it unless a space or a new line is already there.

export interface Inserted {
  text: string;
  /** Where the caret goes: after the phrase. */
  caret: number;
}

const SPACE = /\s/u;
const CLOSES = /[\s.,;:!?)\]،؛؟]/u;

/** Null when the section would pass `max` characters. */
export function insertPhrase(
  text: string,
  { start, end }: { start: number; end: number },
  phrase: string,
  max: number,
): Inserted | null {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const lead = before === '' || SPACE.test(before.slice(-1)) ? '' : ' ';
  const trail = after === '' || CLOSES.test(after.slice(0, 1)) ? '' : ' ';
  const head = `${before}${lead}${phrase}`;
  const next = `${head}${trail}${after}`;
  return next.length > max ? null : { text: next, caret: head.length };
}
