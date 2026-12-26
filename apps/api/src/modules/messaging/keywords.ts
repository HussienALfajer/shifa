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
 * The word a message is, without the quotes or punctuation around it: our own texts show the words
 * in «», and a phone's keyboard adds a full stop (audit PUB-04). Of a sentence, the sentence.
 */
const wordOf = (text: string): string =>
  foldText(text)
    .replace(/^[\s\p{P}\p{S}]+|[\s\p{P}\p{S}]+$/gu, '')
    .trim();

/** «إيقاف», «ايقاف» or STOP, alone. */
export const isOptOut = (text: string): boolean => OPT_OUT.has(wordOf(text));

/** «اشتراك», alone: the word of the opt-in link, and the only way back after an opt-out. */
export const isOptIn = (text: string): boolean => wordOf(text) === OPT_IN;

export type Answer = 'confirm' | 'cancel';

/**
 * What a reminder asks for, alone (A-09-04): «تأكيد» or «إلغاء», with the quotes of the reminder's
 * own text or a full stop around it. Anything more is for a person to read.
 */
export function answerOf(text: string): Answer | null {
  const word = wordOf(text);
  if (word === CONFIRM) return 'confirm';
  return word === CANCEL ? 'cancel' : null;
}
