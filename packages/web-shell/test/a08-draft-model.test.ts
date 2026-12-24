// Slice A-08-06: a prescription's draft as pure data (spec A-08 criteria 5–8, 38–42): no dose is ever
// guessed, the number of pieces follows the dose until one is typed, lines are copied once and
// never past the limit, and two versions of a draft are compared and joined without losing a drug.
import { describe, expect, it } from 'vitest';
import {
  compare,
  type DraftLine,
  draftOfServer,
  drugLine,
  drugWords,
  duplicatesOf,
  freeLine,
  inputOf,
  instructionWords,
  keyOf,
  merged,
  missingOf,
  nameOf,
  piecesOf,
  unitsOf,
  withCopied,
  withDose,
} from '../src/clinical/prescription/model.ts';
import {
  AMOXICILLIN,
  content,
  dose,
  drug,
  EYE_DROPS,
  freeLineOf,
  IBUPROFEN,
  line,
  PARACETAMOL,
  prescription,
} from './a08-prescription-support.ts';

const lines = (...of: DraftLine[]) => ({ lines: of, advice: '' });
const drawn = (...server: Parameters<typeof prescription>[0] & object[]) =>
  draftOfServer(prescription(server));

describe('a line just added', () => {
  it('proposes no dose: everything but the unit is open', () => {
    const added = drugLine(PARACETAMOL);
    expect(added.dose).toEqual({
      amount: null,
      unit: 'tablet',
      frequency: null,
      asNeeded: false,
      timing: 'none',
      duration: null,
    });
    expect(missingOf(added)).toEqual(['amount', 'frequency', 'duration']);
  });

  it('takes the usual dose, and counts its pieces', () => {
    const added = drugLine(PARACETAMOL, dose());
    expect(missingOf(added)).toEqual([]);
    expect(piecesOf(added)).toBe(15);
    expect(instructionWords(added)).toContain('حبة');
  });

  it('is measured by its form, and by its route for a solution', () => {
    expect(unitsOf({ form: 'syrup', route: 'oral' })).toEqual(['ml']);
    expect(unitsOf({ form: 'solution', route: 'oral' })).toEqual(['ml', 'drop']);
    expect(unitsOf({ form: 'solution', route: 'skin' })[0]).toBe('application');
  });

  it('of free text is sent only once its instruction is written', () => {
    const free = freeLine('  شاي بابونج ');
    expect(nameOf(free)).toBe('شاي بابونج');
    expect(missingOf(free)).toEqual(['instruction']);
    expect(inputOf(free)).toBeNull();
    const said = { ...free, free: { name: 'شاي بابونج', instruction: 'كوب\nمساءً' } };
    expect(inputOf(said)?.freeText?.instruction).toBe('كوب مساءً');
  });
});

describe('the number of pieces', () => {
  const typed = { ...drugLine(PARACETAMOL, dose()), quantity: { value: 20, computed: false } };

  it('follows the dose until one is typed, which then stays', () => {
    const longer = dose({ duration: { unit: 'day', count: 7 } });
    expect(piecesOf(withDose(drugLine(PARACETAMOL, dose()), longer))).toBe(21);
    expect(piecesOf(withDose(typed, longer))).toBe(20);
  });

  it('is counted again when the dose counts something else, and gone when nothing is counted', () => {
    const other = withDose(typed, dose({ unit: 'injection' }));
    expect(other.quantity).toEqual({ value: null, computed: true });
    expect(withDose(typed, dose({ unit: 'ml' })).quantity).toBeNull();
  });

  it('cleared stays cleared', () => {
    const none = { ...typed, quantity: null };
    expect(piecesOf(withDose(none, dose({ amount: '2' })))).toBeNull();
  });
});

it('the same content has one key, however the numbers are written', () => {
  const a = drawn(line(1, PARACETAMOL));
  const first = a.lines[0];
  if (!first?.dose) throw new Error('no dose');
  const b = lines(withDose(first, { ...first.dose, amount: '1.0' }));
  expect(keyOf(b)).toBe(keyOf(a));
  expect(keyOf(lines(withDose(first, { ...first.dose, amount: '2' })))).not.toBe(keyOf(a));
});

it('a drug is a duplicate by its name whatever its strength, free text too', () => {
  const strong = drug('paracetamol-1-g-tablet', { nameLatin: 'Paracetamol', strength: '1 g' });
  const mine = [
    drugLine(PARACETAMOL),
    drugLine(AMOXICILLIN),
    drugLine(strong),
    freeLine('أموكسيسيلين'),
  ];
  expect([...duplicatesOf(mine)]).toEqual(mine.map((l) => l.id));
  expect(duplicatesOf([drugLine(PARACETAMOL), drugLine(IBUPROFEN)]).size).toBe(0);
});

it('a Latin name is isolated inside an Arabic sentence; an Arabic one is not', () => {
  expect(drugWords(PARACETAMOL)).toBe('\u2066Paracetamol 500 mg\u2069');
  expect(drugWords(EYE_DROPS)).toBe('قطرة مرطبة');
  expect(drugWords({ ...EYE_DROPS, strength: '120 mg/5 ml' })).toBe(
    'قطرة مرطبة \u2066120 mg/5 ml\u2069',
  );
});

describe('lines copied', () => {
  const mark = { kind: 'copied', date: '4 تشرين الثاني' } as const;

  it('join after those here, once each, marked to be looked at', () => {
    const here = [drugLine(PARACETAMOL)];
    const added = withCopied(here, [content(PARACETAMOL), content(IBUPROFEN)], mark);
    expect(added).toMatchObject({ count: 1, left: 'here' });
    expect(added.lines.map(nameOf)).toEqual(['Paracetamol', 'Ibuprofen']);
    expect(added.lines[1]?.mark).toEqual(mark);
    expect(added.lines[0]).toBe(here[0]);
  });

  it('never pass the limit, and say so', () => {
    const here = Array.from({ length: 14 }, (_, i) => freeLine(`دواء ${'أ'.repeat(i + 1)}`));
    const added = withCopied(here, [content(PARACETAMOL), content(IBUPROFEN)], null);
    expect(added).toMatchObject({ count: 1, left: 'room' });
    expect(added.lines).toHaveLength(15);
  });
});

describe('two versions of one draft', () => {
  const [mine, theirs] = [
    drawn(line(1, PARACETAMOL), line(2, IBUPROFEN)),
    drawn(
      line(1, PARACETAMOL, { dose: dose({ amount: '2' }) }),
      line(5, AMOXICILLIN),
      freeLineOf(6, 'شاي', 'كوب'),
    ),
  ];

  it('say of each line whether it differs or is on one side only', () => {
    const sides = compare(mine, theirs);
    expect(sides.mine.lines.map((l) => l.difference)).toEqual(['differs', 'only']);
    expect(sides.theirs.lines.map((l) => l.difference)).toEqual(['differs', 'only', 'only']);
  });

  it('the same drug added on both devices is one line, not two', () => {
    const [a, b] = [drawn(line(1, PARACETAMOL)), drawn(line(9, PARACETAMOL))];
    expect(compare(a, b).mine.lines[0]?.difference).toBe('same');
    expect(merged(a, b).lines).toHaveLength(1);
  });

  it('joined keep every drug, my dose where one differs, and mark it', () => {
    const both = merged({ ...mine, advice: 'راحة' }, { ...theirs, advice: 'سوائل' });
    expect(both.lines.map(nameOf)).toEqual(['Paracetamol', 'Ibuprofen', 'Amoxicillin', 'شاي']);
    expect(both.lines[0]?.dose?.amount).toBe('1');
    expect(both.lines.map((l) => l.mark?.kind ?? null)).toEqual(['merged', null, null, null]);
    expect(both.advice).toBe('راحة\nسوائل');
  });
});
