// The rules of a visit's mouth (spec B-01a, criteria 4, 11 to 16).
import { describe, expect, it } from 'vitest';
import { recordOn } from '../src/dental/done.ts';
import { emptyChart } from '../src/dental/model.ts';
import { DOCTOR, recordsMouth } from '../src/visit/examples.ts';
import {
  addExtra,
  doneToday,
  type Fact,
  linesOf,
  lostLines,
  type Mouth,
  plansOf,
  signsOf,
  startMouth,
  statusOf,
  TODAY,
  takeOff,
  whyNotExtra,
  withChart,
} from '../src/visit/mouth.ts';

const now: Fact = { by: DOCTOR, date: TODAY, now: true };
const line = (m: Mouth, n: number, key: string) => {
  const found = linesOf(m, n).find((l) => l.key === key);
  if (!found) throw new Error(`no ${key}`);
  return found;
};
const empty = () => startMouth(emptyChart('permanent'));

describe('a record of the visit', () => {
  it('says who made it and when, and only what is new is signed', () => {
    const m = withChart(
      recordsMouth(),
      recordOn(recordsMouth().chart, 47, 'existing', 'caries', ['O']),
      now,
    );
    expect(line(m, 47, '47:existing-caries').fact).toEqual(now);
    expect(line(m, 46, '46:existing-caries').fact?.now).toBe(false);
  });

  it('«تم اليوم» is the same record with its date, and the plan is closed', () => {
    const m = recordsMouth();
    const done = doneToday(m, line(m, 46, '46:planned-rootCanal'), DOCTOR);
    if (typeof done === 'string') throw new Error(done);
    expect(statusOf(line(done, 46, '46:existing-rootCanal'))).toBe(`تم هنا ${TODAY}`);
    expect(plansOf(done).map((l) => l.key)).not.toContain('46:planned-rootCanal');
  });

  it('takes an earlier date', () => {
    const m = recordsMouth();
    const done = doneToday(m, line(m, 48, '48:planned-extracted'), DOCTOR, '20/12/2026');
    if (typeof done === 'string') throw new Error(done);
    expect(line(done, 48, '48:existing-extracted').fact?.done).toBe('20/12/2026');
  });

  it('lists what an extraction ends, signs included', () => {
    const m = recordsMouth();
    const next = withChart(m, recordOn(m.chart, 46, 'existing', 'extracted', []), now);
    expect(lostLines(m, next, [46]).map((l) => l.item)).toEqual(
      expect.arrayContaining(['caries', 'rootCanal', 'crown', 'apical']),
    );
    expect(signsOf(next)[46]?.map((s) => s.sign)).toEqual(['note']);
  });

  it('of a signed visit is ended with a reason and stays readable', () => {
    const m = recordsMouth();
    const next = takeOff(m, line(m, 23, '23:existing-caries'), DOCTOR, 'السن المقصود 24');
    expect(linesOf(next, 23)).toEqual([]);
    expect(next.ended.at(-1)).toMatchObject({ n: 23, why: 'السن المقصود 24' });
  });
});

describe('a sign on a tooth', () => {
  it('is refused where there is no tooth, or an implant', () => {
    const m = recordsMouth();
    expect(whyNotExtra(m, 28, 'existing', 'fracture')).toBeDefined();
    expect(whyNotExtra(m, 36, 'existing', 'mobility')).toBeDefined();
    expect(whyNotExtra(m, 18, 'existing', 'impacted')).toBeUndefined();
  });

  it('is not recorded twice, and done it ends its plan', () => {
    const plan = addExtra(empty(), 26, 'planned', 'sealant', now);
    expect(addExtra(plan, 26, 'planned', 'sealant', now)).toBe(plan);
    const done = addExtra(plan, 26, 'existing', 'sealant', now);
    expect(linesOf(done, 26).map((l) => l.layer)).toEqual(['existing']);
  });
});
