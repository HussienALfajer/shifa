// Spec A-09 criteria 24, 26, ADR-0036: how a code is read out of what a person wrote. It counts only
// right after the fixed phrase, however WhatsApp or a keyboard dressed the message.
import { PASSWORD_PHRASE, PROOF_CODE_ALPHABET, PROOF_PHRASE } from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import {
  codeInMessage,
  foldText,
  newProofCode,
  typedCode,
} from '../../src/modules/identity/proof-code.ts';

const CODE = 'K7Q4MX';

describe('a code in a message', () => {
  it.each([
    ['as the link writes it', `${PROOF_PHRASE} ${CODE}`],
    ['without the colon', `رمز التحقق في شفاء ${CODE}`],
    ['on the next line', `${PROOF_PHRASE}\n${CODE}`],
    ['in small letters', `${PROOF_PHRASE} k7q4mx`],
    ['with direction marks', `\u{200F}${PROOF_PHRASE}\u{200F} \u{202A}${CODE}\u{202C}`],
    ['with tashkeel and a kashida', `رَمز التحقـق في شفاء: ${CODE}`],
    ['with words around it', `مرحبا، ${PROOF_PHRASE} ${CODE} وشكرا`],
    ['with a narrow space', `${PROOF_PHRASE}\u{202F}${CODE}.`],
  ])('is read %s', (_name, text) => {
    expect(codeInMessage(text, PROOF_PHRASE)).toBe(CODE);
  });

  it('reads Arabic digits', () => {
    expect(codeInMessage(`${PROOF_PHRASE} K٧Q٤MX`, PROOF_PHRASE)).toBe(CODE);
    expect(codeInMessage(`${PROOF_PHRASE} K۷Q۴MX`, PROOF_PHRASE)).toBe(CODE);
  });

  it('is read after its own phrase alone', () => {
    expect(codeInMessage(`${PASSWORD_PHRASE} ${CODE}`, PASSWORD_PHRASE)).toBe(CODE);
    expect(codeInMessage(`${PASSWORD_PHRASE} ${CODE}`, PROOF_PHRASE)).toBeNull();
    expect(codeInMessage(`${PROOF_PHRASE} ${CODE}`, PASSWORD_PHRASE)).toBeNull();
  });

  it.each([
    ['a bare code', CODE],
    ['a code hidden in another sentence', `أكّد موعدي ${CODE}`],
    ['the phrase alone', PROOF_PHRASE],
    ['words between the two', `${PROOF_PHRASE} هو ${CODE}`],
    ['a longer word', `${PROOF_PHRASE} ${CODE}7`],
    ['a shorter one', `${PROOF_PHRASE} K7Q4M`],
    ['a letter no code has', `${PROOF_PHRASE} K7Q4MO`],
    ['nothing', ''],
  ])('is not read from %s', (_name, text) => {
    expect(codeInMessage(text, PROOF_PHRASE)).toBeNull();
  });
});

describe('codes', () => {
  it('are six characters nobody mistakes for one another', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 500; i += 1) seen.add(newProofCode());
    expect(seen.size).toBeGreaterThan(495);
    for (const code of seen) {
      expect(code).toHaveLength(6);
      expect(Array.from(code).every((ch) => PROOF_CODE_ALPHABET.includes(ch))).toBe(true);
      expect(typedCode(code)).toBe(code);
    }
    expect(PROOF_CODE_ALPHABET).not.toMatch(/[01OIL]/);
  });

  it('are typed with spaces or dashes, and nothing else passes', () => {
    expect(typedCode(' k7q-4mx ')).toBe(CODE);
    expect(typedCode('K7Q 4MX')).toBe(CODE);
    for (const wrong of ['', 'K7Q4M', 'K7Q4MXX', 'K7Q4M0', '%_%_%_', 'رمزرمز'])
      expect(typedCode(wrong)).toBeNull();
  });

  it('fold text without changing its words', () => {
    expect(foldText('  إيقاف\u{00A0}الرسائل ')).toBe('ايقاف الرسائل');
  });
});
