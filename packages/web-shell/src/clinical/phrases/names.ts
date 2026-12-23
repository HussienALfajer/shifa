// What a phrase is called on a chip, a menu and in a sentence (slice A-07-11): its short name, or
// the start of its text.
import type { DoctorPhrase } from '../data.ts';

const LONGEST = 40;

export function shortName(phrase: Pick<DoctorPhrase, 'label' | 'text'>): string {
  const name = phrase.label ?? phrase.text;
  // By characters, so a cut never splits one.
  const letters = Array.from(name);
  return letters.length > LONGEST ? `${letters.slice(0, LONGEST).join('')}…` : name;
}
