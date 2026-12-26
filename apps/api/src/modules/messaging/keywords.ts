// The words a patient's message may be (spec A-09 criteria 16, 17; ADR-0036, ADR-0060), compared
// after folding: tashkeel, tatweel and bidi controls removed, alef forms made one, Arabic-Indic and
// Persian digits made ASCII, Latin lower-cased, spaces collapsed (the rules of ADR-0034).
import { OPT_IN_KEYWORD } from '@shifa/contracts';
import { foldText } from '../identity/index.ts';

const OPT_OUT = new Set(['إيقاف', 'ايقاف', 'stop'].map(foldText));
const OPT_IN = foldText(OPT_IN_KEYWORD);
const CONFIRM = foldText('تأكيد');
const CANCEL = foldText('إلغاء');

/**
 * Longer than this is a sentence. Asked before the folding, whose normalization costs the square of
 * a long run of combining marks: anyone may write to a clinic's number, and one process serves all.
 */
const WORD_MAX = 256;

/** Any space, punctuation or symbol; the variation selector is part of an emoji such as «❤️». */
const ANY_MARK = /^[\s\p{P}\p{S}\u{FE0F}]$/u;
/** Quotes, full stops and exclamation marks alone. */
const PLAIN_MARK = /^[\s«»"'“”„‘’.۔…!]$/u;

/**
 * The word a message is, without the `marks` around it: our own texts show the words in «», and a
 * phone's keyboard adds a full stop (audit PUB-04). Of a sentence, the sentence. Walked from both
 * ends: a pattern anchored at the end tries every run of marks inside the text.
 */
function wordOf(text: string, marks: RegExp): string {
  if (text.length > WORD_MAX) return '';
  const chars = Array.from(foldText(text));
  let from = 0;
  let to = chars.length;
  while (from < to && marks.test(chars[from] ?? '')) from += 1;
  while (to > from && marks.test(chars[to - 1] ?? '')) to -= 1;
  return chars.slice(from, to).join('');
}

/** «إيقاف», «ايقاف» or STOP, alone, with any mark around it: one who wants out is let out. */
export const isOptOut = (text: string): boolean => OPT_OUT.has(wordOf(text, ANY_MARK));

/**
 * «اشتراك», alone: the word of the opt-in link, and the only way back after an opt-out. It is a
 * consent, so «اشتراك؟» and «❌ اشتراك» are none (OD-314).
 */
export const isOptIn = (text: string): boolean => wordOf(text, PLAIN_MARK) === OPT_IN;

export type Answer = 'confirm' | 'cancel';

/**
 * What a reminder asks for, alone (A-09-04): «تأكيد» or «إلغاء», with the quotes of the reminder's
 * own text or a full stop around it. Anything more is for a person to read.
 */
export function answerOf(text: string): Answer | null {
  const word = wordOf(text, ANY_MARK);
  if (word === CONFIRM) return 'confirm';
  return word === CANCEL ? 'cancel' : null;
}

/** Any of the words above: what a clinic must hear even late. */
export const isKnownWord = (text: string): boolean =>
  isOptOut(text) || isOptIn(text) || answerOf(text) !== null;
