// Spec A-08 criteria 18, 46 (slice A-08-05): a bundle's words go after the plan's on a line of their
// own, and are found again only while they stand there as they were.
import { expect, it } from 'vitest';
import { addedTo, says, without } from '../../src/modules/clinical/plan-words.ts';

const both = (text: string, advice: string) => {
  const added = addedTo(text, advice);
  return { added, next: text + added };
};

it.each([
  ['', 'راحة'],
  ['سوائل', 'راحة'],
  ['سوائل\n', 'راحة'],
  ['سوائل\n\n', 'راحة\nدفء'],
])('what is put after %j comes out whole', (text, advice) => {
  const { added, next } = both(text, advice);
  expect(next.endsWith(advice)).toBe(true);
  expect(next.split('\n')).toContain(advice.split('\n')[0]);
  expect(without(next, added)).toBe(text);
});

it('it comes out of the middle too, leaving what the doctor wrote around it', () => {
  const { added, next } = both('سوائل', 'راحة');
  expect(without(`${next}\nتحليل دم`, added)).toBe('سوائل\nتحليل دم');
  expect(without('راحة\nتحليل دم', 'راحة')).toBe('تحليل دم');
  // What stood before it was taken out, or holds the same letters within a line.
  expect(without('راحة', added)).toBe('');
  expect(without('استراحة\nراحة', added)).toBe('استراحة');
});

it('it is said already only on lines of its own', () => {
  expect(says('سوائل\nراحة\nدفء', 'راحة\nدفء')).toBe(true);
  expect(says('استراحة', 'راحة')).toBe(false);
  expect(says('', 'راحة')).toBe(false);
});

it('it stays once changed, continued on its line, or there twice', () => {
  const { added, next } = both('سوائل', 'راحة');
  expect(without('سوائل\nراحه', added)).toBeNull();
  expect(without(`${next} يومين`, added)).toBeNull();
  expect(without(`${next}\nراحة`, added)).toBeNull();
  expect(without('استراحة', 'راحة')).toBeNull();
  expect(without('', added)).toBeNull();
});
