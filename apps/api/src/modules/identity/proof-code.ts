// The code a person sends to the platform's WhatsApp number (spec A-09 criterion 24, ADR-0036): six
// characters without look-alikes that count only right after the fixed phrase, once the message is
// folded. Pure functions; nothing here is stored or logged.
import { randomInt } from 'node:crypto';
import { PROOF_CODE_ALPHABET, PROOF_CODE_LENGTH, PROOF_PHRASE } from '@shifa/contracts';

const REMOVED =
  /[\u{064B}-\u{065F}\u{0670}\u{06D6}-\u{06ED}\u{0640}\u{200E}\u{200F}\u{202A}-\u{202E}\u{2066}-\u{2069}]/gu;
const ALEF_FORMS = /[\u{0622}\u{0623}\u{0625}\u{0671}]/gu;
const DIGITS = /[\u{0660}-\u{0669}\u{06F0}-\u{06F9}]/gu;
const SPACES =
  /[\t\n\v\f\r \u{0085}\u{00A0}\u{1680}\u{2000}-\u{200D}\u{2028}\u{2029}\u{202F}\u{205F}\u{3000}\u{FEFF}]+/gu;

const asciiDigit = (ch: string): string => {
  const code = ch.charCodeAt(0);
  return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
};

/** Text as it is compared: the folding of ADR-0034, without its spelling rules for names. */
export function foldText(input: string): string {
  return input
    .normalize('NFC')
    .replace(REMOVED, '')
    .replace(ALEF_FORMS, '\u{0627}')
    .replace(DIGITS, asciiDigit)
    .replace(/[A-Z]/g, (ch) => ch.toLowerCase())
    .replace(SPACES, ' ')
    .trim();
}

export function newProofCode(): string {
  let code = '';
  for (let i = 0; i < PROOF_CODE_LENGTH; i += 1) {
    code += PROOF_CODE_ALPHABET.charAt(randomInt(PROOF_CODE_ALPHABET.length));
  }
  return code;
}

/** A code as typed or scanned at reception, or null for anything that cannot be one. */
export function typedCode(input: string): string | null {
  const code = foldText(input).replace(/[ -]/g, '').toUpperCase();
  return isCode(code) ? code : null;
}

const CODE = new RegExp(`^[${PROOF_CODE_ALPHABET}]{${String(PROOF_CODE_LENGTH)}}$`);
const isCode = (value: string) => CODE.test(value);

const PHRASE = foldText(PROOF_PHRASE.replace(/:$/, ''));

/**
 * The code right after the phrase; null without the phrase or a code right after it. Words around
 * them pass; a bare code does not, so a message that hides one («confirm my booking K7Q4MX») proves
 * nothing (the forwarded-link risk of ADR-0036).
 */
export function codeInMessage(text: string): string | null {
  const folded = foldText(text);
  const at = folded.indexOf(PHRASE);
  if (at < 0) return null;
  const rest = folded.slice(at + PHRASE.length).toUpperCase();
  const found = /^[\s:؛،,.-]*([0-9A-Z]{6})(?![0-9A-Z])/.exec(rest)?.[1];
  return found !== undefined && isCode(found) ? found : null;
}
