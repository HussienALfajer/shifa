// Spec A-07 criteria 11, 12 (slice A-07-04): the curated list's search over the published version
// itself. Arabic spelling folds (hamzas, ta marbuta, alef maqsura, tashkeel, «ال»), words may come
// in any order and cut short, a code with or without its dot; the parts that matched are given in
// the shown name's own characters. The golden queries are what a doctor types.
import { DIAGNOSES_2026_1 as LIST } from '@shifa/clinical-templates';
import type { NamedDiagnosis } from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { sameDiagnosis, searchList } from '../../src/modules/clinical/diagnosis-list.ts';

const codes = (query: string, limit = 20) => searchList(LIST, query, limit).map((f) => f.item.code);

/** What a result shows bold, by field. */
const bold = (query: string, code: string) => {
  const found = searchList(LIST, query, 20).find((f) => f.item.code === code);
  return found?.match.map((m) => found.item[m.field].slice(m.start, m.end));
};

describe('the golden queries', () => {
  it.each([
    // Hamza, ta marbuta, alef maqsura, tashkeel and the article, written or left out.
    ['الشقيقه', 'G43.9'],
    ['شقيقة', 'G43.9'],
    ['إكزيما', 'L30.9'],
    ['اكزيما', 'L30.9'],
    ['الأكزيما', 'L30.9'],
    ['ثآليل', 'B07'],
    ['ثاليل', 'B07'],
    ['حصى الكلى', 'N20.0'],
    ['الرَّبو', 'J45.9'],
    ['ربو', 'J45.9'],
    // Any order, cut short; a second name in brackets.
    ['قدم سعفة', 'B35.3'],
    ['التهاب بلعوم', 'J02.9'],
    ['انسداد دمع', 'H04.5'],
    ['حبة حلب', 'B55.1'],
    ['قصر نظر', 'H52.1'],
    ['عوز b12', 'E53.8'],
    // English, any case.
    ['migraine', 'G43.9'],
    ['Kidney ST', 'N20.0'],
    ['thrush', 'B37.0'],
    // Codes: the dot, the case and the digits' script do not matter.
    ['K21.9', 'K21.9'],
    ['k219', 'K21.9'],
    ['K٢١.٩', 'K21.9'],
  ])('«%s» finds %s', (query, code) => {
    expect(codes(query)).toContain(code);
  });

  it('finds nothing for a word’s middle, an unknown word or signs alone', () => {
    for (const query of ['قيقة', 'سكري زرافة', '..', '%%', 'Z99.9', 'E11.99']) {
      expect(codes(query), query).toEqual([]);
    }
  });
});

describe('the order', () => {
  it('puts codes first, in their order', () => {
    const found = codes('E11');
    expect(found.length).toBeGreaterThan(1);
    expect(found).toEqual(found.toSorted());
    expect(found.every((c) => c.startsWith('E11'))).toBe(true);
  });

  it('puts names that begin with the query before names that hold it, the shorter first', () => {
    const found = searchList(LIST, 'السكري', 20);
    const leads = found.map((f) => f.item.nameAr.startsWith('السكري'));
    expect(leads[0]).toBe(true);
    expect(leads).toEqual(leads.toSorted((a, b) => Number(b) - Number(a)));
  });

  it('keeps to the limit', () => {
    expect(codes('التهاب', 5)).toHaveLength(5);
    expect(codes('التهاب', 5)).toEqual(codes('التهاب').slice(0, 5));
  });
});

describe('what matched', () => {
  it('is given in the name’s own characters', () => {
    expect(bold('شقيق', 'G43.9')).toEqual(['شقيق']);
    expect(bold('الشقيقه', 'G43.9')).toEqual(['الشقيقة']);
    expect(bold('قدم سعف', 'B35.3')).toEqual(['سعف', 'قدم']);
    // The article typed, and none in the name.
    expect(bold('المع', 'B82.9')).toEqual(['مع']);
    expect(bold('migr', 'G43.9')).toEqual(['Migr']);
    expect(bold('k219', 'K21.9')).toEqual(['K21.9']);
    expect(bold('k21', 'K21.9')).toEqual(['K21']);
  });
});

describe('the same diagnosis (gap 10)', () => {
  const text = (t: string): NamedDiagnosis => ({ kind: 'free_text', list: null, text: t });
  const listed = (query: string): NamedDiagnosis => ({
    kind: 'list',
    list: searchList(LIST, query, 1)[0]?.item ?? null,
    text: null,
  });

  it('is told by its code or its name, however spelled', () => {
    expect(sameDiagnosis(listed('G43.9'), listed('شقيقة'))).toBe(true);
    expect(sameDiagnosis(listed('G43.9'), text('الشقيقه'))).toBe(true);
    expect(sameDiagnosis(text('MIGRAINE '), listed('G43.9'))).toBe(true);
    expect(sameDiagnosis(text('ألم  الركبة'), text('الم الركبه'))).toBe(true);
    expect(sameDiagnosis(text('ألم الركبة'), text('ألم الكتف'))).toBe(false);
    expect(sameDiagnosis(listed('G43.9'), listed('J45.9'))).toBe(false);
  });
});
