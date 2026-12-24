// The two words a patient's message may be (spec A-09 criterion 16; ADR-0036, ADR-0060), compared
// after folding: tashkeel, tatweel and bidi controls removed, alef forms made one, Arabic-Indic and
// Persian digits made ASCII, Latin lower-cased, spaces collapsed (the rules of ADR-0034).
import { OPT_IN_KEYWORD } from '@shifa/contracts';
import { foldText } from '../identity/index.ts';

const OPT_OUT = new Set(['إيقاف', 'ايقاف', 'stop'].map(foldText));
const OPT_IN = foldText(OPT_IN_KEYWORD);

/** «إيقاف», «ايقاف» or STOP, alone. */
export const isOptOut = (text: string): boolean => OPT_OUT.has(foldText(text));

/** «اشتراك», alone: the word of the opt-in link, and the only way back after an opt-out. */
export const isOptIn = (text: string): boolean => foldText(text) === OPT_IN;
