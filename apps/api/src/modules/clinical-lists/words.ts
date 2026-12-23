// How a typed query finds a drug or a list's item (spec A-08 criteria 4, 57; ADR-0034; slice
// A-08-02): every word of the query starts another word of what the item is called, in Arabic or
// Latin, Arabic spelling folded. A word is read as it is first, and without the article «ال» only when
// nothing is called so: «الب» begins «ألبيندازول», «الحديد» is «حديد».
import { foldArabic } from '@shifa/contracts';

const ARTICLE = '\u{0627}\u{0644}';
/** Letters with their marks, or digits: «500mg» is two words, as «500 mg» is. */
const WORD = /[\p{L}\p{M}]+|\p{N}+/gu;
/** Units after a number, as a doctor may type them in Arabic: the lists hold the Latin ones. */
const UNITS: ReadonlyMap<string, string> = new Map([
  ['ملغ', 'mg'],
  ['مغ', 'mg'],
  ['ملجم', 'mg'],
  ['ملغم', 'mg'],
  ['ميليغرام', 'mg'],
  ['مليغرام', 'mg'],
  ['مكغ', 'mcg'],
  ['ميكروغرام', 'mcg'],
  ['غ', 'g'],
  ['غرام', 'g'],
  ['مل', 'ml'],
]);

/** «أل…», «إل…» and «آل…» begin with a letter of the word's own, not with the article. */
const OWN_ALEF = /^[\u{0622}\u{0623}\u{0625}]/u;

export interface Word {
  readonly whole: string;
  /** Without the article; the whole word when it has none. */
  readonly bare: string;
}

const bare = (word: string) =>
  word.startsWith(ARTICLE) && word.length > ARTICLE.length + 1 ? word.slice(ARTICLE.length) : word;

/** The words of `texts`, folded, in order. */
export const wordsOf = (...texts: readonly (string | null)[]): Word[] =>
  texts.flatMap((text) => {
    const raw = (text ?? '').normalize('NFC');
    const own = new Set((raw.match(WORD) ?? []).filter((w) => OWN_ALEF.test(w)).map(foldArabic));
    const words = foldArabic(raw).toLowerCase().match(WORD) ?? [];
    return words.map((word, i) => {
      const unit = /^\p{N}/u.test(words[i - 1] ?? '') ? UNITS.get(word) : undefined;
      const whole = unit ?? word;
      return { whole, bare: own.has(whole) ? whole : bare(whole) };
    });
  });

/** Whether `word` begins with `q`, its article said or not. */
const begins = (word: Word, q: string) => word.whole.startsWith(q) || word.bare.startsWith(q);

/** Whether each of `query` starts a word of its own among `words`. */
function matches(words: readonly Word[], query: readonly string[]): boolean {
  const left = [...words];
  // The longest first: a short word must not take the only place of a longer one.
  return [...query]
    .sort((a, b) => b.length - a.length)
    .every((q) => {
      const at = left.findIndex((w) => begins(w, q));
      if (at < 0) return false;
      left.splice(at, 1);
      return true;
    });
}

/**
 * Those of `items` that `query` finds, and which of their `firsts` it leads with. As typed; when
 * that finds nothing, without the query's articles.
 */
export function finding<T>(
  items: readonly T[],
  wordsIn: (item: T) => readonly Word[],
  query: readonly Word[],
): { found: T[]; leads: (firsts: readonly Word[]) => boolean } {
  const by = (typed: readonly string[]) => ({
    found: typed.length === 0 ? [] : items.filter((item) => matches(wordsIn(item), typed)),
    leads: (firsts: readonly Word[]) => firsts.some((f) => begins(f, typed[0] ?? '')),
  });
  const whole = by(query.map((q) => q.whole));
  return whole.found.length > 0 ? whole : by(query.map((q) => q.bare));
}
