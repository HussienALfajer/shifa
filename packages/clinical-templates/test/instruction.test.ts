// Spec A-08 criteria 6, 39, 42 (slice A-08-03): the Arabic instruction over every frequency, timing
// and duration with Arabic number forms, what a line lacks, and the quantity of what is counted.
import { describe, expect, it } from 'vitest';
import {
  doseText,
  durationText,
  frequencyText,
  type InstructionDose,
  instructionOf,
  isCountable,
  missingParts,
  quantityOf,
} from '../src/instruction.ts';

const DOSE: InstructionDose = {
  amount: '1',
  unit: 'tablet',
  frequency: { kind: 'perDay', value: 3 },
  asNeeded: false,
  timing: 'after',
  duration: { unit: 'day', count: 5 },
};
const dose = (over: Partial<InstructionDose>): InstructionDose => ({ ...DOSE, ...over });

describe('the instruction', () => {
  it('reads as on the approved sheet', () => {
    expect(instructionOf(DOSE)).toBe('حبة واحدة · 3 مرات يوميًا · بعد الطعام · لمدة 5 أيام');
  });

  it('leaves out what is open, and the duration of a single dose', () => {
    const open = { amount: null, unit: null, frequency: null, timing: null, duration: null };
    expect(instructionOf(dose(open))).toBe('');
    expect(instructionOf(dose({ duration: null, timing: 'none' }))).toBe(
      'حبة واحدة · 3 مرات يوميًا',
    );
    expect(instructionOf(dose({ frequency: { kind: 'once', value: null } }))).toBe(
      'حبة واحدة · جرعة واحدة فقط · بعد الطعام',
    );
  });
});

describe('the dose', () => {
  it.each([
    ['0.25', 'tablet', 'ربع حبة'],
    ['0.5', 'tablet', 'نصف حبة'],
    ['1', 'tablet', 'حبة واحدة'],
    ['1.0', 'tablet', 'حبة واحدة'],
    ['1.5', 'tablet', 'حبة ونصف'],
    ['2', 'tablet', 'حبتان'],
    ['2.5', 'tablet', 'حبتان ونصف'],
    ['3', 'tablet', '3 حبات'],
    ['3.5', 'tablet', '3.5 حبة'],
    ['10', 'drop', '10 نقط'],
    ['11', 'drop', '11 نقطة'],
    ['100', 'drop', '100 نقطة'],
    ['103', 'drop', '103 نقط'],
    ['2', 'capsule', 'كبسولتان'],
    ['2', 'puff', 'بختان'],
    ['4', 'spray', '4 بخات'],
    ['1', 'sachet', 'كيس واحد'],
    ['12', 'sachet', '12 كيسًا'],
    ['3', 'suppository', '3 تحاميل'],
    ['1', 'injection', 'حقنة واحدة'],
    ['7.5', 'ml', '7.5 مل'],
    ['500', 'mg', '500 ملغ'],
    ['1000', 'iu', '1000 وحدة دولية'],
    ['1', 'application', 'طبقة رقيقة'],
    [null, 'application', 'طبقة رقيقة'],
    [null, 'tablet', null],
  ] as const)('%s %s', (amount, unit, text) => {
    expect(doseText({ amount, unit })).toBe(text);
  });

  it('calls a lozenge «قرص»', () => {
    expect(doseText({ amount: '1', unit: 'tablet' }, 'lozenge')).toBe('قرص واحد');
    expect(doseText({ amount: '2', unit: 'tablet' }, 'lozenge')).toBe('قرصان');
  });

  it('calls a patch «لصاقة», never a layer', () => {
    // How many is never guessed.
    expect(doseText({ amount: null, unit: 'application' }, 'patch')).toBeNull();
    expect(missingParts(dose({ amount: null, unit: 'application' }), 'patch')).toEqual(['amount']);
    expect(doseText({ amount: '1', unit: 'application' }, 'patch')).toBe('لصاقة واحدة');
    expect(doseText({ amount: '2', unit: 'application' }, 'patch')).toBe('لصاقتان');
    expect(doseText({ amount: null, unit: 'application' }, 'cream')).toBe('طبقة رقيقة');
  });
});

describe('the frequency', () => {
  it.each([
    ['perDay', 1, 'مرة يوميًا', 'عند اللزوم، حتى مرة واحدة يوميًا'],
    ['perDay', 2, 'مرتين يوميًا', 'عند اللزوم، حتى مرتين يوميًا'],
    ['perDay', 3, '3 مرات يوميًا', 'عند اللزوم، حتى 3 مرات يوميًا'],
    ['perDay', 4, '4 مرات يوميًا', 'عند اللزوم، حتى 4 مرات يوميًا'],
    ['perDay', 5, '5 مرات يوميًا', 'عند اللزوم، حتى 5 مرات يوميًا'],
    ['perDay', 6, '6 مرات يوميًا', 'عند اللزوم، حتى 6 مرات يوميًا'],
    ['everyHours', 1, 'كل ساعة', 'كل ساعة عند اللزوم'],
    ['everyHours', 2, 'كل ساعتين', 'كل ساعتين عند اللزوم'],
    ['everyHours', 8, 'كل 8 ساعات', 'كل 8 ساعات عند اللزوم'],
    ['everyHours', 10, 'كل 10 ساعات', 'كل 10 ساعات عند اللزوم'],
    ['everyHours', 12, 'كل 12 ساعة', 'كل 12 ساعة عند اللزوم'],
    ['everyHours', 72, 'كل 72 ساعة', 'كل 72 ساعة عند اللزوم'],
    ['once', null, 'جرعة واحدة فقط', 'جرعة واحدة فقط عند اللزوم'],
  ] as const)('%s %s', (kind, value, always, needed) => {
    const frequency = { kind, value };
    expect(frequencyText({ frequency, asNeeded: false })).toBe(always);
    expect(frequencyText({ frequency, asNeeded: true })).toBe(needed);
  });
});

describe('the timing', () => {
  it.each([
    ['before', 'قبل الطعام'],
    ['with', 'مع الطعام'],
    ['after', 'بعد الطعام'],
    ['bedtime', 'عند النوم'],
  ] as const)('%s', (timing, text) => {
    expect(instructionOf(dose({ timing }))).toBe(
      `حبة واحدة · 3 مرات يوميًا · ${text} · لمدة 5 أيام`,
    );
  });
});

describe('the duration', () => {
  it.each([
    ['day', 1, 'لمدة يوم واحد'],
    ['day', 2, 'لمدة يومين'],
    ['day', 3, 'لمدة 3 أيام'],
    ['day', 10, 'لمدة 10 أيام'],
    ['day', 14, 'لمدة 14 يومًا'],
    ['day', 100, 'لمدة 100 يوم'],
    ['day', 105, 'لمدة 105 أيام'],
    ['week', 1, 'لمدة أسبوع واحد'],
    ['week', 2, 'لمدة أسبوعين'],
    ['week', 6, 'لمدة 6 أسابيع'],
    ['week', 12, 'لمدة 12 أسبوعًا'],
    ['month', 1, 'لمدة شهر واحد'],
    ['month', 2, 'لمدة شهرين'],
    ['month', 3, 'لمدة 3 أشهر'],
    ['month', 18, 'لمدة 18 شهرًا'],
    ['ongoing', null, 'باستمرار حتى المراجعة'],
  ] as const)('%s %s', (unit, count, text) => {
    expect(durationText({ duration: { unit, count } })).toBe(text);
  });
});

describe('what a line lacks', () => {
  it('is its dose, frequency and duration', () => {
    expect(missingParts(DOSE)).toEqual([]);
    expect(missingParts(dose({ timing: null }))).toEqual([]);
    expect(
      missingParts(dose({ amount: null, unit: null, frequency: null, duration: null })),
    ).toEqual(['amount', 'frequency', 'duration']);
  });

  it('is no duration for a single dose, and no amount for a layer', () => {
    const once = { kind: 'once', value: null } as const;
    expect(missingParts(dose({ frequency: once, duration: null }))).toEqual([]);
    expect(missingParts(dose({ amount: null, unit: 'application' }))).toEqual([]);
    expect(missingParts(dose({ duration: { unit: 'ongoing', count: null } }))).toEqual([]);
  });
});

describe('the quantity', () => {
  it.each([
    [{}, 15],
    [{ amount: '0.5' }, 8],
    [
      {
        amount: '0.1',
        frequency: { kind: 'perDay', value: 1 },
        duration: { unit: 'day', count: 30 },
      },
      3,
    ],
    [{ frequency: { kind: 'everyHours', value: 8 } }, 15],
    [{ frequency: { kind: 'everyHours', value: 72 }, duration: { unit: 'day', count: 5 } }, 2],
    [{ frequency: { kind: 'once', value: null }, duration: null }, 1],
    [{ duration: { unit: 'week', count: 2 } }, 42],
    [{ duration: { unit: 'month', count: 1 }, unit: 'capsule' }, 90],
    [{ duration: { unit: 'ongoing', count: null } }, null],
    [{ duration: null }, null],
    [{ amount: null }, null],
    [{ frequency: null }, null],
    [{ unit: 'ml' }, null],
    [{ unit: 'drop' }, null],
    [{ amount: '900', duration: { unit: 'month', count: 12 } }, null],
  ] as [Partial<InstructionDose>, number | null][])('%j', (over, pieces) => {
    expect(quantityOf(dose(over))).toBe(pieces);
  });

  it('counts pieces only', () => {
    expect(
      ['tablet', 'capsule', 'sachet', 'suppository', 'injection'].every((u) =>
        isCountable(u as never),
      ),
    ).toBe(true);
    expect(isCountable('application')).toBe(false);
    expect(isCountable(null)).toBe(false);
  });
});
