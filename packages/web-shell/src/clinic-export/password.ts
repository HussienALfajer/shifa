// The archive's password (slice A-12-06; spec A-12 criteria 33, 34; improvement 7): the contract's
// rule said before anything is sent, and one suggested from the browser's secure source. It lives in
// the dialog's state only: in no request before the start, no storage, no log, no query's cache.
import { CLINIC_EXPORT_RULES, easyArchivePassword } from '@shifa/contracts';

export type PasswordProblem = 'short' | 'long' | 'letters' | 'easy';

const { passwordMin, passwordMax } = CLINIC_EXPORT_RULES;

export function passwordProblem(password: string): PasswordProblem | null {
  // The letters first: twelve Arabic letters are long enough and still refused.
  if (!/^[\x20-\x7e]*$/.test(password)) return 'letters';
  if (password.length < passwordMin) return 'short';
  if (password.length > passwordMax) return 'long';
  return easyArchivePassword(password) ? 'easy' : null;
}

/** Said while it is typed; what more signs may still mend waits until the field is left. */
export const saidAtOnce = (problem: PasswordProblem): boolean =>
  problem === 'letters' || problem === 'long';

/** 64 words that are easy to read, say and type: 6 bits each. */
const WORDS = [
  ...['qamar', 'zaytun', 'barada', 'yasmin', 'nahr', 'jabal', 'bahr', 'rumman'],
  ...['warda', 'najma', 'shams', 'matar', 'thalj', 'rabee', 'sayf', 'kharif'],
  ...['shita', 'sabah', 'masa', 'layl', 'fajr', 'ghaym', 'reeh', 'barq'],
  ...['laymun', 'tuffah', 'inab', 'teen', 'jawz', 'lawz', 'fustuq', 'karaz'],
  ...['asal', 'khubz', 'qahwa', 'shay', 'naana', 'zaatar', 'summaq', 'kamun'],
  ...['kitab', 'qalam', 'daftar', 'waraq', 'baab', 'shubbak', 'miftah', 'sirag'],
  ...['asfour', 'hamam', 'ghazal', 'faras', 'nahla', 'farasha', 'samak', 'nisr'],
  ...['azraq', 'akhdar', 'ahmar', 'abyad', 'fidda', 'dahab', 'lulu', 'marjan'],
] as const;

/** One of `below` with no lean to any: a value past the last whole turn is thrown away. */
function pick(below: number): number {
  const limit = Math.floor(2 ** 32 / below) * below;
  const box = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(box);
    const [value = 0] = box;
    if (value < limit) return value % below;
  }
}

const word = () => WORDS[pick(WORDS.length)] ?? WORDS[0];

/**
 * «qamar-7294-zaytun-barada-nahr-shams-laymun-3018»: six words and two numbers of four, over 62
 * bits. The archive's format derives its key in 1,000 rounds and no more, so a guess is cheap and
 * the length carries all the strength: longer than the drawn example on purpose.
 */
export function suggestPassword(): string {
  const number = () => String(pick(10_000)).padStart(4, '0');
  const more = Array.from({ length: 5 }, word);
  return [word(), number(), ...more, number()].join('-');
}
