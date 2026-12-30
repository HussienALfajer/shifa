// The rules of the root canal, the tests of the nerve and the surgery note, as they are drawn.
import { describe, expect, it } from 'vitest';
import {
  type Canal,
  corrected,
  FILLED,
  FIRST_DAY,
  lengthDoubt,
  live,
  NEW_SESSION,
  newest,
  noLength,
  noteOf,
  SECOND,
  underOf,
  unfilled,
  type Work,
  written,
} from '../src/canal/model.ts';
import {
  differs,
  going,
  staying,
  surgery,
  surgeryLines,
  title,
  tooth,
} from '../src/canal/surgery-model.ts';
import { NO_TESTS, tested, testLines } from '../src/canal/tests-model.ts';
import { TODAY } from '../src/care/model.ts';

const first = SECOND.canals[0] as Canal;

describe('a value of a canal', () => {
  it('stays under the one of today, with its day and its dentist', () => {
    const c = written(first, 'length', '20');
    expect(newest(c, 'length')).toMatchObject({ v: '20', day: TODAY });
    expect(underOf(c, 'length')).toMatchObject({ v: '19.5', day: FIRST_DAY });
  });
  it('typed letter by letter is still one value, and emptied gives the old one back', () => {
    const c = written(written(first, 'length', '2'), 'length', '20.5');
    expect(c.has.length).toHaveLength(2);
    expect(written(c, 'length', '').has.length).toEqual(first.has.length);
  });
  it('corrects the old one only when the dentist says so, with a reason', () => {
    const c = written(first, 'length', '20');
    expect(newest(c, 'length')?.fixes).toBeUndefined();
    const fixed = corrected(c, 'length', 'خطأ في القياس');
    expect(newest(written(fixed, 'length', '20.5'), 'length')).toMatchObject({
      v: '20.5',
      fixes: 'خطأ في القياس',
    });
    expect(fixed.has.length?.[1]?.v).toBe('19.5');
  });
});

it.each([
  ['', undefined],
  ['8', undefined],
  ['35', undefined],
  ['19.5', undefined],
  ['195', '19.5'],
  ['1.9', '19'],
  ['400', undefined],
])('a length of «%s» was meant as %s', (text, meant) => {
  const doubt = lengthDoubt(text);
  expect(doubt?.meant).toBe(meant);
  expect(doubt !== undefined).toBe(['195', '1.9', '400'].includes(text));
});

describe('what is left', () => {
  it('is every canal that is neither filled nor impossible to find', () => {
    expect(unfilled(SECOND)).toHaveLength(3);
    expect(unfilled(FILLED)).toHaveLength(0);
    const lost: Work = { ...SECOND, canals: [written(first, 'state', 'missing')] };
    expect(unfilled(lost)).toHaveLength(0);
    const none: Work = { ...SECOND, canals: [{ ...first, gone: 'فرع' }] };
    expect(live(none)).toHaveLength(0);
  });
  it('a filled canal without a length is pointed at', () => {
    const c: Canal = { id: 'x', name: 'P', has: {} };
    expect(noLength({ ...SECOND, canals: [written(c, 'state', 'filled')] })).toHaveLength(1);
    expect(noLength(FILLED)).toHaveLength(0);
  });
  it('a session that wrote nothing adds nothing to the note', () => {
    expect(noteOf('46', SECOND)).toEqual([]);
    const lines = noteOf('46', { ...SECOND, now: { ...NEW_SESSION, dam: 'نعم' } });
    expect(lines).toEqual(['سحب عصب السن 46، بدأ ولم يكتمل.', 'الحاجز المطاطي: نعم.']);
  });
});

describe('the tests of the nerve', () => {
  it('one that was not done is not written, and is not «no response»', () => {
    const all = tested(NO_TESTS, '46', 'cold', 'لا استجابة');
    expect(testLines(all)).toEqual(['السن 46. البرد: لا استجابة.']);
    expect(testLines(tested(all, '46', 'cold', ''))).toEqual([]);
  });
});

describe('the surgery note', () => {
  it('says nothing of what was not said', () => {
    expect(surgeryLines(surgery())).toEqual([]);
  });
  it('takes out only the teeth that came out', () => {
    const s = surgery({
      teeth: [tooth(18, { out: 'خرج كاملًا' }), tooth(48, { out: 'لم يُقلع اليوم' }), tooth(38)],
    });
    expect(going(s).map((t) => t.n)).toEqual([18, 38]);
    expect(staying(s).map((t) => t.n)).toEqual([48]);
    expect(title(s)).toBe('قلع الأسنان 18 و48 و38');
  });
  it('points at a kind that is not the one of the plan', () => {
    const s = surgery({ teeth: [tooth(38, { way: 'بسيط' })] });
    expect(differs(s, 'جراحي')).toHaveLength(1);
    expect(differs(s, 'بسيط')).toHaveLength(0);
    expect(differs(surgery(), 'جراحي')).toHaveLength(0);
  });
});
