// How a typed query finds a drug or a list's item (spec A-08 criteria 4, 57; ADR-0034; slice
// A-08-02): every word of the query starts another word of what the item is called, in Arabic or
// Latin, Arabic spelling folded and its article «ال» aside.
import { foldArabic } from '@shifa/contracts';

const ARTICLE = '\u{0627}\u{0644}';
/** Letters with their marks, or digits: «500mg» is two words, as «500 mg» is. */
const WORD = /[\p{L}\p{M}]+|\p{N}+/gu;
/** Units after a number, as a doctor may type them in Arabic: the lists hold the Latin ones. */
const UNITS: ReadonlyMap<string, string> = new Map([
  ['ملغ', 'mg'],
  ['مغ', 'mg'],
  ['ملجم', 'mg'],
  ['مكغ', 'mcg'],
  ['غ', 'g'],
  ['غرام', 'g'],
  ['مل', 'ml'],
]);

const bare = (word: string) =>
  word.startsWith(ARTICLE) && word.length > ARTICLE.length + 1 ? word.slice(ARTICLE.length) : word;

/** The words of `texts`, folded, in order. */
export const wordsOf = (...texts: readonly (string | null)[]): string[] =>
  texts.flatMap((text) => {
    const words = foldArabic(text ?? '')
      .toLowerCase()
      .match(WORD);
    return (words ?? []).map((word, i) => {
      const unit = /^\p{N}/u.test(words?.[i - 1] ?? '') ? UNITS.get(word) : undefined;
      return unit ?? bare(word);
    });
  });

/** Whether each of `query` starts a word of its own among `words`. */
export function matchesWords(words: readonly string[], query: readonly string[]): boolean {
  const left = [...words];
  // The longest first: a short word must not take the only place of a longer one.
  return [...query]
    .sort((a, b) => b.length - a.length)
    .every((q) => {
      const at = left.findIndex((w) => w.startsWith(q));
      if (at < 0) return false;
      left.splice(at, 1);
      return true;
    });
}
